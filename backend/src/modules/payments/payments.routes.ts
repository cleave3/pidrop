import { Router } from "express";
import { AuthGuard } from "../../middleware/authGuard";
import { validate } from "../../middleware/validator";
import { PaymentsController } from "./payments.controller";
import { PaymentsSchema } from "./payments.schema";

const router = Router();

router.get("/tips/leaderboard", PaymentsController.getTipLeaderboard);
router.get("/my", AuthGuard.requireAuth, PaymentsController.getMyPayments);
router.post("/intent", AuthGuard.requireAuth, validate(PaymentsSchema.createIntent), PaymentsController.createIntent);
router.post("/approve", AuthGuard.requireAuth, validate(PaymentsSchema.approve), PaymentsController.approvePayment);
router.post("/complete", AuthGuard.requireAuth, validate(PaymentsSchema.complete), PaymentsController.completePayment);
router.post("/cancel", AuthGuard.requireAuth, validate(PaymentsSchema.cancel), PaymentsController.cancelPayment);

export default router;
