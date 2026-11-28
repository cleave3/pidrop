import { PiAuthResult, PiIncompletePayment, PiPaymentCallbacks, PiPaymentData, PiSdkInstance } from "../types/pi";

let initialized = false;

function getSdk(): PiSdkInstance {
  if (typeof window === "undefined" || !window.Pi) {
    throw new Error(
      "Pi SDK is unavailable here. Open PiDrop inside Pi Sandbox (Staging) or Pi Browser to sign in with Pi."
    );
  }
  return window.Pi;
}

export function ensurePiSdkInitialized(): PiSdkInstance {
  const sdk = getSdk();
  if (!initialized) {
    const useSandbox = (import.meta.env.VITE_PI_SANDBOX ?? "true") !== "false";
    sdk.init({ version: "2.0", sandbox: useSandbox });
    initialized = true;
  }
  return sdk;
}

export async function authenticateWithPiSdk(
  onIncompletePaymentFound?: (payment: PiIncompletePayment) => void
): Promise<PiAuthResult> {
  const sdk = ensurePiSdkInitialized();
  return sdk.authenticate(["username", "payments", "wallet_address"], onIncompletePaymentFound);
}

export function startPiSdkPayment(paymentData: PiPaymentData, callbacks: PiPaymentCallbacks): void {
  const sdk = ensurePiSdkInitialized();
  sdk.createPayment(paymentData, callbacks);
}
