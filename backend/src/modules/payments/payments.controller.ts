import { handleRequest } from "../../middleware/asyncHandler";
import { PaymentsService } from "./payments.service";

export class PaymentsController {
  static createIntent = handleRequest(PaymentsService.createIntent);
  static approvePayment = handleRequest(PaymentsService.approvePayment);
  static completePayment = handleRequest(PaymentsService.completePayment);
  static cancelPayment = handleRequest(PaymentsService.cancelPayment);
  static getMyPayments = handleRequest(PaymentsService.getMyPayments);
  static getTipLeaderboard = handleRequest(PaymentsService.getTipLeaderboard);
}
