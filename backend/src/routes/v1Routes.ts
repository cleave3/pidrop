import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes";
import dropsRoutes from "../modules/drops/drops.routes";
import paymentsRoutes from "../modules/payments/payments.routes";
import payoutsRoutes from "../modules/payouts/payouts.routes";

const v1Routes = Router();

v1Routes.use("/auth", authRoutes);
v1Routes.use("/drops", dropsRoutes);
v1Routes.use("/payments", paymentsRoutes);
v1Routes.use("/payouts", payoutsRoutes);

export default v1Routes;
