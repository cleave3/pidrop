import { HTTP_CODES } from "../../core/httpCodes";
import { throwError } from "../../core/utils";
import { getDatabase } from "../../models/database";

export type PayoutStatus = "pending" | "created" | "submitted" | "completed" | "failed" | "cancelled";

export interface PayoutRow {
  id: number;
  idempotency_key: string;
  creator_id: number;
  pi_uid: string;
  amount_pi: number;
  memo: string;
  pi_payment_id: string | null;
  txid: string | null;
  status: PayoutStatus;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export class PayoutsRepository {
  static getCreatorBalance(userId: number): number {
    const db = getDatabase();
    const row = db
      .prepare("SELECT available_balance_pi FROM users WHERE id = ?")
      .get(userId) as { available_balance_pi: number } | undefined;
    return row ? Number(row.available_balance_pi) : 0;
  }

  static listForCreator(userId: number): PayoutRow[] {
    const db = getDatabase();
    return db
      .prepare("SELECT * FROM payouts WHERE creator_id = ? ORDER BY created_at DESC, id DESC LIMIT 30")
      .all(userId) as PayoutRow[];
  }

  static findByIdForCreator(payoutId: number, creatorId: number): PayoutRow | undefined {
    const db = getDatabase();
    return db
      .prepare("SELECT * FROM payouts WHERE id = ? AND creator_id = ? LIMIT 1")
      .get(payoutId, creatorId) as PayoutRow | undefined;
  }

  static reservePayoutAtomically(input: {
    creatorId: number;
    piUid: string;
    amountPi: number;
    memo: string;
    idempotencyKey: string;
    dailyLimitPi: number;
  }): { payout: PayoutRow; reused: boolean } {
    const db = getDatabase();
    const tx = db.transaction(() => {
      const existing = db
        .prepare("SELECT * FROM payouts WHERE idempotency_key = ? AND creator_id = ? LIMIT 1")
        .get(input.idempotencyKey, input.creatorId) as PayoutRow | undefined;
      if (existing) {
        return { payout: existing, reused: true };
      }

      const userRow = db
        .prepare("SELECT available_balance_pi FROM users WHERE id = ?")
        .get(input.creatorId) as { available_balance_pi: number } | undefined;
      if (!userRow) {
        throwError("Creator account not found.", HTTP_CODES.NOT_FOUND);
      }
      if (userRow.available_balance_pi + 1e-9 < input.amountPi) {
        throwError("Insufficient creator Pi balance for this withdrawal.", HTTP_CODES.BAD_REQUEST);
      }

      const dailyRow = db
        .prepare(
          `SELECT COALESCE(SUM(amount_pi), 0) AS today_total
           FROM payouts
           WHERE creator_id = ?
             AND status NOT IN ('failed', 'cancelled')
             AND date(created_at) = date('now')`
        )
        .get(input.creatorId) as { today_total: number };

      if (dailyRow.today_total + input.amountPi > input.dailyLimitPi) {
        throwError(
          `Daily withdrawal limit (${input.dailyLimitPi} Pi) would be exceeded.`,
          HTTP_CODES.BAD_REQUEST
        );
      }

      const debited = db
        .prepare(
          `UPDATE users
           SET available_balance_pi = ROUND(available_balance_pi - ?, 4),
               updated_at = datetime('now')
           WHERE id = ? AND available_balance_pi + 1e-9 >= ?`
        )
        .run(input.amountPi, input.creatorId, input.amountPi);

      if (debited.changes === 0) {
        throwError("Insufficient creator Pi balance for this withdrawal.", HTTP_CODES.BAD_REQUEST);
      }

      const inserted = db
        .prepare(
          `INSERT INTO payouts (idempotency_key, creator_id, pi_uid, amount_pi, memo, status)
           VALUES (?, ?, ?, ?, ?, 'pending')
           RETURNING *`
        )
        .get(input.idempotencyKey, input.creatorId, input.piUid, input.amountPi, input.memo) as PayoutRow;

      return { payout: inserted, reused: false };
    });

    return tx();
  }

  static attachPiPaymentId(payoutId: number, piPaymentId: string): PayoutRow {
    const db = getDatabase();
    return db
      .prepare(
        `UPDATE payouts
         SET pi_payment_id = ?, status = 'created', error_code = NULL, error_message = NULL, updated_at = datetime('now')
         WHERE id = ?
         RETURNING *`
      )
      .get(piPaymentId, payoutId) as PayoutRow;
  }

  static markSubmitted(payoutId: number, txid: string): PayoutRow {
    const db = getDatabase();
    return db
      .prepare(
        `UPDATE payouts
         SET txid = ?, status = 'submitted', error_code = NULL, error_message = NULL, updated_at = datetime('now')
         WHERE id = ?
         RETURNING *`
      )
      .get(txid, payoutId) as PayoutRow;
  }

  static markCompleted(payoutId: number, txid?: string | null): PayoutRow {
    const db = getDatabase();
    return db
      .prepare(
        `UPDATE payouts
         SET status = 'completed',
             txid = COALESCE(?, txid),
             error_code = NULL,
             error_message = NULL,
             updated_at = datetime('now')
         WHERE id = ?
         RETURNING *`
      )
      .get(txid ?? null, payoutId) as PayoutRow;
  }

  static recordTransientError(payoutId: number, errorCode: string, errorMessage: string): PayoutRow {
    const db = getDatabase();
    return db
      .prepare(
        `UPDATE payouts
         SET error_code = ?, error_message = ?, updated_at = datetime('now')
         WHERE id = ?
         RETURNING *`
      )
      .get(errorCode.slice(0, 64), errorMessage.slice(0, 240), payoutId) as PayoutRow;
  }

  static failAndRefundAtomically(
    payoutId: number,
    targetStatus: "failed" | "cancelled",
    errorCode: string,
    errorMessage: string
  ): PayoutRow {
    const db = getDatabase();
    const tx = db.transaction(() => {
      const current = db.prepare("SELECT * FROM payouts WHERE id = ?").get(payoutId) as PayoutRow;
      if (current.status === "failed" || current.status === "cancelled" || current.status === "completed") {
        return current;
      }

      const updated = db
        .prepare(
          `UPDATE payouts
           SET status = ?, error_code = ?, error_message = ?, updated_at = datetime('now')
           WHERE id = ? AND status NOT IN ('failed', 'cancelled', 'completed')
           RETURNING *`
        )
        .get(targetStatus, errorCode.slice(0, 64), errorMessage.slice(0, 240), payoutId) as PayoutRow;

      db.prepare(
        `UPDATE users
         SET available_balance_pi = ROUND(available_balance_pi + ?, 4),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(updated.amount_pi, updated.creator_id);

      return updated;
    });

    return tx();
  }
}
