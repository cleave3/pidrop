import { getDatabase } from "../../models/database";

export type PaymentStatus = "intent_created" | "approved" | "completed" | "cancelled" | "failed";

export interface PaymentRow {
  id: number;
  pi_payment_id: string | null;
  intent_reference: string;
  kind: "drop" | "tip";
  buyer_id: number;
  drop_id: number | null;
  recipient_user_id: number | null;
  amount_pi: number;
  memo: string;
  status: PaymentStatus;
  txid: string | null;
  created_at: string;
  updated_at: string;
}

export class PaymentsRepository {
  static createIntent(input: {
    intentReference: string;
    kind: "drop" | "tip";
    buyerId: number;
    dropId: number | null;
    recipientUserId: number | null;
    amountPi: number;
    memo: string;
  }): PaymentRow {
    const db = getDatabase();
    return db
      .prepare(
        `INSERT INTO payments (
          intent_reference, kind, buyer_id, drop_id, recipient_user_id, amount_pi, memo, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'intent_created')
        RETURNING *`
      )
      .get(
        input.intentReference,
        input.kind,
        input.buyerId,
        input.dropId,
        input.recipientUserId,
        input.amountPi,
        input.memo
      ) as PaymentRow;
  }

  static findByIntentReference(intentReference: string): PaymentRow | undefined {
    const db = getDatabase();
    return db.prepare("SELECT * FROM payments WHERE intent_reference = ? LIMIT 1").get(intentReference) as
      | PaymentRow
      | undefined;
  }

  static findByPiPaymentId(piPaymentId: string): PaymentRow | undefined {
    const db = getDatabase();
    return db.prepare("SELECT * FROM payments WHERE pi_payment_id = ? LIMIT 1").get(piPaymentId) as
      | PaymentRow
      | undefined;
  }

  static markApproved(paymentDbId: number, piPaymentId: string): PaymentRow {
    const db = getDatabase();
    return db
      .prepare(
        `UPDATE payments
         SET pi_payment_id = ?, status = 'approved', updated_at = datetime('now')
         WHERE id = ? AND status IN ('intent_created', 'approved')
         RETURNING *`
      )
      .get(piPaymentId, paymentDbId) as PaymentRow;
  }

  static completeAtomically(paymentDbId: number, txid: string, tipNote: string): PaymentRow {
    const db = getDatabase();
    const tx = db.transaction(() => {
      const payment = db.prepare("SELECT * FROM payments WHERE id = ?").get(paymentDbId) as PaymentRow;
      if (payment.status === "completed") {
        return payment;
      }

      const updated = db
        .prepare(
          `UPDATE payments
           SET status = 'completed', txid = ?, updated_at = datetime('now')
           WHERE id = ? AND status IN ('approved', 'intent_created')
           RETURNING *`
        )
        .get(txid, paymentDbId) as PaymentRow;

      if (updated.kind === "drop" && updated.drop_id) {
        db.prepare(
          `INSERT INTO entitlements (user_id, drop_id, payment_id)
           VALUES (?, ?, ?)
           ON CONFLICT(user_id, drop_id) DO NOTHING`
        ).run(updated.buyer_id, updated.drop_id, updated.id);
      } else if (updated.kind === "tip" && updated.recipient_user_id) {
        db.prepare(
          `INSERT INTO tips (sender_id, recipient_id, payment_id, amount_pi, note)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(payment_id) DO NOTHING`
        ).run(updated.buyer_id, updated.recipient_user_id, updated.id, updated.amount_pi, tipNote);
      }

      if (updated.recipient_user_id && updated.recipient_user_id !== updated.buyer_id) {
        db.prepare(
          `UPDATE users
           SET available_balance_pi = ROUND(available_balance_pi + ?, 4),
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(updated.amount_pi, updated.recipient_user_id);
      }

      return updated;
    });

    return tx();
  }

  static markCancelled(buyerId: number, piPaymentId?: string, intentReference?: string): void {
    const db = getDatabase();
    if (piPaymentId) {
      db.prepare(
        `UPDATE payments SET status = 'cancelled', updated_at = datetime('now')
         WHERE pi_payment_id = ? AND buyer_id = ? AND status != 'completed'`
      ).run(piPaymentId, buyerId);
      return;
    }
    if (intentReference) {
      db.prepare(
        `UPDATE payments SET status = 'cancelled', updated_at = datetime('now')
         WHERE intent_reference = ? AND buyer_id = ? AND status != 'completed'`
      ).run(intentReference, buyerId);
    }
  }

  static listForBuyer(buyerId: number) {
    const db = getDatabase();
    return db
      .prepare(
        `SELECT
          p.id, p.pi_payment_id AS piPaymentId, p.intent_reference AS intentReference,
          p.kind, p.amount_pi AS amountPi, p.memo, p.status, p.txid, p.created_at AS createdAt,
          d.title AS dropTitle, d.slug AS dropSlug,
          ru.username AS recipientUsername
        FROM payments p
        LEFT JOIN drops d ON d.id = p.drop_id
        LEFT JOIN users ru ON ru.id = p.recipient_user_id
        WHERE p.buyer_id = ?
        ORDER BY p.created_at DESC, p.id DESC
        LIMIT 50`
      )
      .all(buyerId);
  }

  static getTipLeaderboard() {
    const db = getDatabase();
    return db
      .prepare(
        `SELECT
          u.username,
          COUNT(t.id) AS tipCount,
          ROUND(COALESCE(SUM(t.amount_pi), 0), 4) AS totalPiReceived
        FROM tips t
        INNER JOIN users u ON u.id = t.recipient_id
        GROUP BY u.id, u.username
        ORDER BY totalPiReceived DESC, tipCount DESC
        LIMIT 10`
      )
      .all();
  }
}
