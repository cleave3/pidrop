export interface PioneerUser {
  id: number;
  piUid: string;
  username: string;
}

export interface DigitalDrop {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: string;
  pricePi: number;
  creatorUsername: string;
  previewExcerpt: string;
  fileName: string;
  fileSizeBytes: number;
  downloadCount: number;
  createdAt: string;
  unlocked: boolean;
}

export interface CreateDropPayload {
  title: string;
  tagline: string;
  description: string;
  category: string;
  pricePi: number;
  previewExcerpt: string;
  fileName: string;
  fileContent: string;
}

export interface PaymentIntentResponse {
  intentReference: string;
  amountPi: number;
  memo: string;
  metadata: Record<string, unknown>;
}

export interface PaymentHistoryItem {
  id: number;
  piPaymentId: string | null;
  intentReference: string;
  kind: "drop" | "tip";
  amountPi: number;
  memo: string;
  status: string;
  txid: string | null;
  createdAt: string;
  dropTitle: string | null;
  dropSlug: string | null;
  recipientUsername: string | null;
}

export interface TipLeaderboardEntry {
  username: string;
  tipCount: number;
  totalPiReceived: number;
}

export interface CreatorPayoutItem {
  id: number;
  idempotencyKey: string;
  amountPi: number;
  memo: string;
  piPaymentId: string | null;
  txid: string | null;
  status: "pending" | "created" | "submitted" | "completed" | "failed" | "cancelled";
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PayoutSummaryResponse {
  availableBalancePi: number;
  minWithdrawalPi: number;
  maxSingleWithdrawalPi: number;
  dailyLimitPi: number;
  a2uConfigured: boolean;
  payouts: CreatorPayoutItem[];
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}
