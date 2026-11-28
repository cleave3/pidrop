import { owi } from "owi-validator";
import { Config } from "../../core/config";
import { RequestValidatorBuilder, ValidationIssue } from "../../middleware/validator";

export class PayoutsSchema {
  static withdraw: RequestValidatorBuilder = (req) => {
    const body = req.body || {};
    return {
      fields: {
        amountPi: owi(body.amountPi).number().required().error("Withdrawal amount in Pi is required").exec(),
        idempotencyKey: owi(body.idempotencyKey)
          .string()
          .min(8)
          .max(80)
          .optional()
          .error("idempotencyKey must be 8–80 characters")
          .exec(),
        memo: owi(body.memo).string().max(120).optional().error("Memo cannot exceed 120 characters").exec(),
      },
      refine: () => {
        const issues: ValidationIssue[] = [];
        if (typeof body.amountPi !== "number" || !Number.isFinite(body.amountPi)) {
          issues.push({ field: "amountPi", message: "Withdrawal amount must be a valid number" });
        } else if (body.amountPi < Config.payoutMinPi) {
          issues.push({
            field: "amountPi",
            message: `Minimum withdrawal is ${Config.payoutMinPi} Pi`,
          });
        } else if (body.amountPi > Config.payoutMaxSinglePi) {
          issues.push({
            field: "amountPi",
            message: `Single payout cannot exceed ${Config.payoutMaxSinglePi} Pi`,
          });
        }
        return issues;
      },
    };
  };

  static reconcileParam: RequestValidatorBuilder = (req) => ({
    fields: {
      id: owi(req.params?.id).string().min(1).required().error("Payout ID is required").exec(),
    },
  });
}
