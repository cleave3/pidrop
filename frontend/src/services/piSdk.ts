import { PiAuthResult, PiIncompletePayment, PiPaymentCallbacks, PiPaymentData, PiSdkInstance } from "../types/pi";

const PINET_HOST_PATTERN = /^https:\/\/(?:([a-zA-Z0-9-]+)\.)?pinet\.com(\/|$)/i;

let initPromise: Promise<void> | null = null;

function getSdk(): PiSdkInstance {
  if (typeof window === "undefined" || !window.Pi) {
    throw new Error(
      "Pi SDK is unavailable here. Open PiDrop inside Pi Browser or Pi Sandbox to sign in with Pi."
    );
  }
  return window.Pi;
}

export function isPiNetEnvironment(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if (PINET_HOST_PATTERN.test(document.referrer)) {
    return true;
  }
  try {
    const origins = window.location.ancestorOrigins;
    if (origins && origins.length > 0) {
      return Array.from(origins).some((origin) => PINET_HOST_PATTERN.test(origin));
    }
  } catch {
    // Ignore restricted ancestorOrigins access in older WebViews.
  }
  return false;
}

export function getPiBrowserDirectUrl(): string {
  if (typeof window === "undefined") return "pi://pidrop.nifyofinance.com";
  return `pi://${window.location.host}${window.location.pathname}`;
}

export async function ensurePiSdkInitialized(): Promise<PiSdkInstance> {
  const sdk = getSdk();
  if (!initPromise) {
    initPromise = Promise.resolve(sdk.init({ version: "2.0" })).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return sdk;
}

export async function authenticateWithPiSdk(
  onIncompletePaymentFound?: (payment: PiIncompletePayment) => void
): Promise<string> {
  const sdk = await ensurePiSdkInitialized();
  const authResult: PiAuthResult = await sdk.authenticate(
    ["username", "payments", "wallet_address"],
    onIncompletePaymentFound
  );
  return authResult.accessToken;
}

export async function startPiSdkPayment(
  paymentData: PiPaymentData,
  callbacks: PiPaymentCallbacks
): Promise<void> {
  if (isPiNetEnvironment()) {
    throw new Error(
      `Pi Payments are unsupported inside PiNet (*.pinet.com). Open ${window.location.origin} directly inside Pi Browser to complete this payment.`
    );
  }
  const sdk = await ensurePiSdkInitialized();
  sdk.createPayment(paymentData, callbacks);
}
