import crypto from "node:crypto";
import { IRequest } from "../../@types/interfaces";
import { Config } from "../../core/config";
import { HTTP_CODES } from "../../core/httpCodes";
import { logger } from "../../core/logger";
import { metrics, withSpan } from "../../core/tracing";
import { throwError } from "../../core/utils";
import { getPiA2UClient } from "./payouts.client";
import { PayoutRow, PayoutsRepository } from "./payouts.repository";

function assertA2UCredentialsConfigured(): void {
  if (!Config.piNetworkApiKey || !Config.piWalletSeed) {
    throwError(
      "A2U payouts require both PI_NETWORK_API_KEY and PI_WALLET_SEED configured on the server.",
      HTTP_CODES.SERVICE_UNAVAILABLE
    );
  }
}

function formatPayoutDto(row: PayoutRow) {
  return {
    id: row.id,
    idempotencyKey: row.idempotency_key,
    amountPi: row.amount_pi,
    memo: row.memo,
    piPaymentId: row.pi_payment_id,
    txid: row.txid,
    status: row.status,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function extractPiErrorInfo(error: unknown): { code: string; message: string } {
  const errObj = error as {
    code?: string;
    message?: string;
    response?: { status?: number; data?: { error?: string; error_description?: string; message?: string } };
  };
  const code =
    errObj?.code ||
    errObj?.response?.data?.error ||
    (errObj?.response?.status ? `http_${errObj.response.status}` : "a2u_error");
  const message =
    errObj?.response?.data?.error_description ||
    errObj?.response?.data?.message ||
    errObj?.message ||
    "Pi A2U payout failed";
  return { code: String(code), message: String(message) };
}

export class PayoutsService {
  static async getSummary(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }

    const availableBalancePi = PayoutsRepository.getCreatorBalance(req.user.id);
    const payouts = PayoutsRepository.listForCreator(req.user.id).map(formatPayoutDto);

    return {
      data: {
        availableBalancePi,
        minWithdrawalPi: Config.payoutMinPi,
        maxSingleWithdrawalPi: Config.payoutMaxSinglePi,
        dailyLimitPi: Config.payoutDailyLimitPi,
        a2uConfigured: Boolean(Config.piNetworkApiKey && Config.piWalletSeed),
        payouts,
      },
    };
  }

  static async withdraw(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }
    assertA2UCredentialsConfigured();

    const body = req.body as {
      amountPi: number;
      idempotencyKey?: string;
      memo?: string;
    };

    const amountPi = Number(body.amountPi.toFixed(4));
    const idempotencyKey = (body.idempotencyKey || `payout_${crypto.randomUUID()}`).trim();
    const memo = (body.memo?.trim() || `PiDrop creator payout for @${req.user.username}`).slice(0, 120);

    const reservation = PayoutsRepository.reservePayoutAtomically({
      creatorId: req.user.id,
      piUid: req.user.piUid,
      amountPi,
      memo,
      idempotencyKey,
      dailyLimitPi: Config.payoutDailyLimitPi,
    });

    if (reservation.reused) {
      return {
        code: HTTP_CODES.OK,
        message: "Returned existing payout for idempotencyKey",
        data: formatPayoutDto(reservation.payout),
      };
    }

    let payout = reservation.payout;
    const piClient = getPiA2UClient();

    try {
      const piPaymentId = await withSpan("pi.a2u.create", req.traceparent, () =>
        piClient.createPayment({
          amount: payout.amount_pi,
          memo: payout.memo,
          metadata: {
            kind: "creator_payout",
            payoutId: payout.id,
            idempotencyKey: payout.idempotency_key,
          },
          uid: payout.pi_uid,
        })
      );

      payout = PayoutsRepository.attachPiPaymentId(payout.id, piPaymentId);
    } catch (error) {
      const info = extractPiErrorInfo(error);
      PayoutsRepository.failAndRefundAtomically(payout.id, "failed", info.code, info.message);
      logger.error("A2U createPayment failed before submission; balance refunded", {
        payoutId: payout.id,
        errorCode: info.code,
        traceparent: req.traceparent,
      });
      metrics.increment("a2u_payouts_failed_total", { stage: "create" });
      throwError(
        `${info.message}. If you recently updated scopes, please sign out and sign in with Pi again to grant wallet_address consent.`,
        HTTP_CODES.BAD_GATEWAY,
        { payoutId: payout.id, code: info.code }
      );
    }

    try {
      const txid = await withSpan("pi.a2u.submit", req.traceparent, () =>
        piClient.submitPayment(payout.pi_payment_id!)
      );
      payout = PayoutsRepository.markSubmitted(payout.id, txid);

      await withSpan("pi.a2u.complete", req.traceparent, () =>
        piClient.completePayment(payout.pi_payment_id!, txid)
      );
      payout = PayoutsRepository.markCompleted(payout.id, txid);
      metrics.increment("a2u_payouts_completed_total");

      return {
        code: HTTP_CODES.CREATED,
        message: "Pi payout completed",
        data: formatPayoutDto(payout),
      };
    } catch (error) {
      const info = extractPiErrorInfo(error);
      PayoutsRepository.recordTransientError(payout.id, info.code, info.message);
      logger.warn("A2U payout requires reconciliation", {
        payoutId: payout.id,
        piPaymentId: payout.pi_payment_id,
        errorCode: info.code,
        traceparent: req.traceparent,
      });
      metrics.increment("a2u_payouts_needs_reconcile_total");
      throwError(
        `Payout initiated (${payout.pi_payment_id}) but needs reconciliation: ${info.message}`,
        HTTP_CODES.BAD_GATEWAY,
        { payoutId: payout.id, piPaymentId: payout.pi_payment_id, status: payout.status }
      );
    }
  }

  static async reconcile(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }
    assertA2UCredentialsConfigured();

    const payoutId = Number(req.params.id);
    if (!Number.isInteger(payoutId) || payoutId <= 0) {
      throwError("Invalid payout ID.", HTTP_CODES.BAD_REQUEST);
    }

    const payout = PayoutsRepository.findByIdForCreator(payoutId, req.user.id);
    if (!payout) {
      throwError("Payout record not found.", HTTP_CODES.NOT_FOUND);
    }

    if (payout.status === "completed" || payout.status === "failed" || payout.status === "cancelled") {
      return {
        message: `Payout already in terminal state (${payout.status})`,
        data: formatPayoutDto(payout),
      };
    }

    if (!payout.pi_payment_id) {
      const refunded = PayoutsRepository.failAndRefundAtomically(
        payout.id,
        "failed",
        "missing_payment_id",
        "No Pi payment was created before interruption; balance refunded."
      );
      return {
        message: "Refunded unsubmitted payout",
        data: formatPayoutDto(refunded),
      };
    }

    const piClient = getPiA2UClient();
    const remote = await withSpan("pi.a2u.get", req.traceparent, () =>
      piClient.getPayment(payout.pi_payment_id!)
    );

    if (remote.status.developer_completed) {
      const completed = PayoutsRepository.markCompleted(payout.id, remote.transaction?.txid || payout.txid);
      return { message: "Payout reconciled as completed", data: formatPayoutDto(completed) };
    }

    if (remote.status.cancelled || remote.status.user_cancelled) {
      const refunded = PayoutsRepository.failAndRefundAtomically(
        payout.id,
        "cancelled",
        "pi_cancelled",
        "Pi Server cancelled the payout; balance refunded."
      );
      return { message: "Payout cancelled and balance refunded", data: formatPayoutDto(refunded) };
    }

    const txid =
      remote.transaction?.txid ||
      payout.txid ||
      (await withSpan("pi.a2u.submit_reconcile", req.traceparent, () =>
        piClient.submitPayment(payout.pi_payment_id!)
      ));

    PayoutsRepository.markSubmitted(payout.id, txid);
    await withSpan("pi.a2u.complete_reconcile", req.traceparent, () =>
      piClient.completePayment(payout.pi_payment_id!, txid)
    );
    const completed = PayoutsRepository.markCompleted(payout.id, txid);
    metrics.increment("a2u_payouts_reconciled_total");

    return {
      message: "Payout reconciled and completed",
      data: formatPayoutDto(completed),
    };
  }
}
