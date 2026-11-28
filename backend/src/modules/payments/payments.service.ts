import crypto from "node:crypto";
import { IRequest } from "../../@types/interfaces";
import { Config } from "../../core/config";
import { HTTP_CODES } from "../../core/httpCodes";
import { metrics, withSpan } from "../../core/tracing";
import { throwError } from "../../core/utils";
import { AuthRepository } from "../auth/auth.repository";
import { DropsRepository } from "../drops/drops.repository";
import { PaymentRow, PaymentsRepository } from "./payments.repository";

interface PiRemotePayment {
  identifier?: string;
  user_uid?: string;
  amount?: number;
  direction?: string;
  metadata?: { intentReference?: string };
  transaction?: { txid?: string } | null;
}

function requirePiApiKey(): string {
  if (!Config.piNetworkApiKey) {
    throwError(
      "PI_NETWORK_API_KEY is not configured on the backend server. Add it from Pi Developers Settings before testing payments.",
      HTTP_CODES.SERVICE_UNAVAILABLE
    );
  }
  return Config.piNetworkApiKey;
}

async function fetchPiPayment(paymentId: string, traceparent?: string): Promise<PiRemotePayment> {
  const apiKey = requirePiApiKey();
  return withSpan("pi.payments.get", traceparent, async () => {
    const headers: Record<string, string> = {
      Authorization: `Key ${apiKey}`,
    };
    if (traceparent) {
      headers.traceparent = traceparent;
    }

    let response: Response;
    try {
      response = await fetch(`${Config.piApiBaseUrl}/payments/${encodeURIComponent(paymentId)}`, {
        method: "GET",
        headers,
      });
    } catch {
      throwError("Unable to reach Pi Network Payments API.", HTTP_CODES.BAD_GATEWAY);
    }

    if (!response.ok) {
      throwError(`Unable to verify Pi payment (${response.status}).`, HTTP_CODES.BAD_GATEWAY);
    }

    return (await response.json()) as PiRemotePayment;
  });
}

function assertU2APaymentMatchesIntent(
  remote: PiRemotePayment,
  expected: PaymentRow,
  expectedUserUid: string
): void {
  if (remote.direction && remote.direction !== "user_to_app") {
    throwError("Invalid payment direction for storefront payment.", HTTP_CODES.BAD_REQUEST);
  }
  if (remote.user_uid && remote.user_uid !== expectedUserUid) {
    throwError("Pi payment user does not match authenticated Pioneer.", HTTP_CODES.FORBIDDEN);
  }
  if (typeof remote.amount === "number" && Math.abs(remote.amount - expected.amount_pi) > 1e-6) {
    throwError("Pi payment amount does not match server price.", HTTP_CODES.BAD_REQUEST);
  }
  if (remote.metadata?.intentReference && remote.metadata.intentReference !== expected.intent_reference) {
    throwError("Pi payment metadata reference mismatch.", HTTP_CODES.BAD_REQUEST);
  }
}

async function callPiPaymentsApi(
  pathSuffix: string,
  body: Record<string, unknown> | undefined,
  traceparent?: string
): Promise<void> {
  const apiKey = requirePiApiKey();
  return withSpan(`pi.payments.${pathSuffix}`, traceparent, async () => {
    const headers: Record<string, string> = {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    };
    if (traceparent) {
      headers.traceparent = traceparent;
    }

    let response: Response;
    try {
      response = await fetch(`${Config.piApiBaseUrl}/payments/${pathSuffix}`, {
        method: "POST",
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throwError("Unable to reach Pi Network Payments API.", HTTP_CODES.BAD_GATEWAY);
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throwError(
        `Pi Payments API rejected request (${response.status})${errorText ? `: ${errorText.slice(0, 140)}` : ""}`,
        HTTP_CODES.BAD_GATEWAY
      );
    }
  });
}

export class PaymentsService {
  static async createIntent(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }

    const body = req.body as {
      kind: "drop" | "tip";
      dropId?: number;
      recipientUsername?: string;
      amountPi?: number;
      note?: string;
    };

    const intentReference = `pidrop_${crypto.randomUUID()}`;

    if (body.kind === "drop") {
      const drop = DropsRepository.findBySlugOrId(String(body.dropId));
      if (!drop) {
        throwError("Digital drop not found.", HTTP_CODES.NOT_FOUND);
      }
      if (drop.creator_id === req.user.id || DropsRepository.hasEntitlement(req.user.id, drop.id)) {
        throwError("You already own this digital drop.", HTTP_CODES.CONFLICT);
      }

      const memo = `PiDrop: ${drop.title}`.slice(0, 120);
      const intent = PaymentsRepository.createIntent({
        intentReference,
        kind: "drop",
        buyerId: req.user.id,
        dropId: drop.id,
        recipientUserId: drop.creator_id,
        amountPi: drop.price_pi,
        memo,
      });

      metrics.increment("payment_intents_created", { kind: "drop" });
      return {
        code: HTTP_CODES.CREATED,
        message: "Payment intent created",
        data: {
          intentReference: intent.intent_reference,
          amountPi: intent.amount_pi,
          memo: intent.memo,
          metadata: {
            intentReference: intent.intent_reference,
            kind: "drop",
            dropId: drop.id,
          },
        },
      };
    }

    const recipient = AuthRepository.findByUsername(body.recipientUsername!.trim());
    if (!recipient) {
      throwError("Recipient Pioneer creator was not found.", HTTP_CODES.NOT_FOUND);
    }

    const amountPi = Number(body.amountPi!.toFixed(4));
    const memo = body.note?.trim()
      ? `Tip @${recipient.username}: ${body.note.trim()}`.slice(0, 120)
      : `PiDrop tip for @${recipient.username}`;

    const intent = PaymentsRepository.createIntent({
      intentReference,
      kind: "tip",
      buyerId: req.user.id,
      dropId: null,
      recipientUserId: recipient.id,
      amountPi,
      memo,
    });

    metrics.increment("payment_intents_created", { kind: "tip" });
    return {
      code: HTTP_CODES.CREATED,
      message: "Tip payment intent created",
      data: {
        intentReference: intent.intent_reference,
        amountPi: intent.amount_pi,
        memo: intent.memo,
        metadata: {
          intentReference: intent.intent_reference,
          kind: "tip",
          recipientUsername: recipient.username,
          note: body.note?.trim() || "",
        },
      },
    };
  }

  static async approvePayment(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }

    const { paymentId, intentReference } = req.body as { paymentId: string; intentReference: string };
    const payment = PaymentsRepository.findByIntentReference(intentReference);
    if (!payment || payment.buyer_id !== req.user.id) {
      throwError("Matching payment intent was not found.", HTTP_CODES.NOT_FOUND);
    }

    if (payment.status === "completed" || (payment.status === "approved" && payment.pi_payment_id === paymentId)) {
      return {
        message: "Payment already approved",
        data: { status: payment.status, paymentId: payment.pi_payment_id },
      };
    }

    const remotePayment = await fetchPiPayment(paymentId, req.traceparent);
    assertU2APaymentMatchesIntent(remotePayment, payment, req.user.piUid);

    await callPiPaymentsApi(`${encodeURIComponent(paymentId)}/approve`, undefined, req.traceparent);
    const updated = PaymentsRepository.markApproved(payment.id, paymentId);
    metrics.increment("payments_approved_total", { kind: payment.kind });

    return {
      message: "Payment approved",
      data: {
        status: updated.status,
        paymentId: updated.pi_payment_id,
      },
    };
  }

  static async completePayment(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }

    const { paymentId, txid } = req.body as { paymentId: string; txid: string };
    const payment = PaymentsRepository.findByPiPaymentId(paymentId);
    if (!payment || payment.buyer_id !== req.user.id) {
      throwError("Approved payment record not found.", HTTP_CODES.NOT_FOUND);
    }

    if (payment.status === "completed") {
      return {
        message: "Payment already completed",
        data: {
          status: payment.status,
          paymentId: payment.pi_payment_id,
          txid: payment.txid,
          dropId: payment.drop_id,
        },
      };
    }

    const remotePayment = await fetchPiPayment(paymentId, req.traceparent);
    assertU2APaymentMatchesIntent(remotePayment, payment, req.user.piUid);
    if (remotePayment.transaction?.txid && remotePayment.transaction.txid !== txid) {
      throwError("Submitted blockchain txid does not match Pi payment record.", HTTP_CODES.BAD_REQUEST);
    }

    await callPiPaymentsApi(`${encodeURIComponent(paymentId)}/complete`, { txid }, req.traceparent);
    const completed = PaymentsRepository.completeAtomically(payment.id, txid, payment.memo);
    metrics.increment("payments_completed_total", { kind: payment.kind });

    return {
      message: "Payment completed",
      data: {
        status: completed.status,
        paymentId: completed.pi_payment_id,
        txid: completed.txid,
        dropId: completed.drop_id,
      },
    };
  }

  static async cancelPayment(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }
    const { paymentId, intentReference } = (req.body || {}) as {
      paymentId?: string;
      intentReference?: string;
    };
    PaymentsRepository.markCancelled(req.user.id, paymentId, intentReference);
    return { message: "Payment cancelled" };
  }

  static async getMyPayments(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }
    return {
      data: {
        items: PaymentsRepository.listForBuyer(req.user.id),
      },
    };
  }

  static async getTipLeaderboard() {
    return {
      data: {
        items: PaymentsRepository.getTipLeaderboard(),
      },
    };
  }
}
