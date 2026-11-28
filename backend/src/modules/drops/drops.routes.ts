import { Router } from "express";
import { AuthGuard } from "../../middleware/authGuard";
import { validate } from "../../middleware/validator";
import { DropsController } from "./drops.controller";
import { DropsSchema } from "./drops.schema";

const router = Router();

router.get("/", AuthGuard.optionalAuth, validate(DropsSchema.listDrops), DropsController.listDrops);
router.get("/library/me", AuthGuard.requireAuth, DropsController.getLibrary);
router.get("/:id", AuthGuard.optionalAuth, validate(DropsSchema.dropIdParam), DropsController.getDrop);
router.post("/", AuthGuard.requireAuth, validate(DropsSchema.createDrop), DropsController.createDrop);
router.get(
  "/:id/download",
  AuthGuard.requireAuth,
  validate(DropsSchema.dropIdParam),
  DropsController.downloadDrop
);

export default router;
