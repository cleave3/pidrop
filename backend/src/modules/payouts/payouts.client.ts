import PiNetwork from "pi-backend";
import { PaymentArgs, PaymentDTO } from "pi-backend/dist/types";
import { Config } from "../../core/config";

export interface PiA2UClient {
  createPayment(paymentData: PaymentArgs): Promise<string>;
  submitPayment(paymentId: string): Promise<string>;
  completePayment(paymentId: string, txid: string): Promise<PaymentDTO>;
  getPayment(paymentId: string): Promise<PaymentDTO>;
  cancelPayment(paymentId: string): Promise<PaymentDTO>;
  getIncompleteServerPayments(): Promise<Array<PaymentDTO>>;
}

let customClientForTesting: PiA2UClient | null = null;

export function setPiA2UClientForTesting(client: PiA2UClient | null): void {
  customClientForTesting = client;
}

export function getPiA2UClient(): PiA2UClient {
  if (customClientForTesting) {
    return customClientForTesting;
  }
  return new PiNetwork(Config.piNetworkApiKey, Config.piWalletSeed);
}
