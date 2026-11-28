import { PiAuthResult, PiIncompletePayment, PiPaymentCallbacks, PiPaymentData, PiSdkInstance } from "../types/pi";

let initPromise: Promise<void> | null = null;

function getSdk(): PiSdkInstance {
  if (typeof window === "undefined" || !window.Pi) {
    throw new Error(
      "Pi SDK is unavailable here. Open PiDrop inside Pi Sandbox or Pi Browser to sign in with Pi."
    );
  }
  return window.Pi;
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
  const sdk = await ensurePiSdkInitialized();
  sdk.createPayment(paymentData, callbacks);
}
