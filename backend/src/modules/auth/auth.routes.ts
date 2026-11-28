import { Router } from "express";
import { AuthGuard } from "../../middleware/authGuard";
import { validate } from "../../middleware/validator";
import { AuthController } from "./auth.controller";
import { AuthSchema } from "./auth.schema";

const router = Router();

router.post("/pi", validate(AuthSchema.signInWithPi), AuthController.signInWithPi);
router.get("/me", AuthGuard.requireAuth, AuthController.getCurrentUser);

export default router;
