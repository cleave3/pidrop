import { Router } from "express";
import { AuthGuard } from "../../middleware/authGuard";
import { validate } from "../../middleware/validator";
import { PayoutsController } from "./payouts.controller";
import { PayoutsSchema } from "./payouts.schema";

const router = Router();

router.get("/summary", AuthGuard.requireAuth, PayoutsController.getSummary);
router.post("/withdraw", AuthGuard.requireAuth, validate(PayoutsSchema.withdraw), PayoutsController.withdraw);
router.post("/:id/reconcile", AuthGuard.requireAuth, validate(PayoutsSchema.reconcileParam), PayoutsController.reconcile);

export default router;
