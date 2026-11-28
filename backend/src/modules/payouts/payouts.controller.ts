import { handleRequest } from "../../middleware/asyncHandler";
import { HTTP_CODES } from "../../core/httpCodes";
import { PayoutsService } from "./payouts.service";

export class PayoutsController {
  static getSummary = handleRequest(PayoutsService.getSummary);
  static withdraw = handleRequest(PayoutsService.withdraw, HTTP_CODES.CREATED);
  static reconcile = handleRequest(PayoutsService.reconcile);
}
