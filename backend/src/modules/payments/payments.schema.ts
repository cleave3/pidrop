import { owi } from "owi-validator";
import { RequestValidatorBuilder, ValidationIssue } from "../../middleware/validator";

export class PaymentsSchema {
  static createIntent: RequestValidatorBuilder = (req) => {
    const body = req.body || {};
    return {
      fields: {
        kind: owi(body.kind).string().required().error("Payment kind must be 'drop' or 'tip'").exec(),
        dropId: owi(body.dropId).number().optional().error("dropId must be a number").exec(),
        recipientUsername: owi(body.recipientUsername)
          .string()
          .optional()
          .error("recipientUsername must be a string")
          .exec(),
        amountPi: owi(body.amountPi).number().optional().error("amountPi must be a number").exec(),
        note: owi(body.note).string().max(180).optional().error("Note cannot exceed 180 characters").exec(),
      },
      refine: () => {
        const issues: ValidationIssue[] = [];
        if (body.kind !== "drop" && body.kind !== "tip") {
          issues.push({ field: "kind", message: "Payment kind must be 'drop' or 'tip'" });
          return issues;
        }
        if (body.kind === "drop") {
          if (typeof body.dropId !== "number" || !Number.isInteger(body.dropId) || body.dropId <= 0) {
            issues.push({ field: "dropId", message: "A valid dropId is required to purchase a digital drop" });
          }
        }
        if (body.kind === "tip") {
          if (typeof body.recipientUsername !== "string" || body.recipientUsername.trim().length < 2) {
            issues.push({ field: "recipientUsername", message: "Recipient creator username is required for a tip" });
          }
          if (typeof body.amountPi !== "number" || !Number.isFinite(body.amountPi) || body.amountPi < 0.1) {
            issues.push({ field: "amountPi", message: "Tip amount must be at least 0.1 Pi" });
          } else if (body.amountPi > 1000) {
            issues.push({ field: "amountPi", message: "Tip amount cannot exceed 1,000 Pi" });
          }
        }
        return issues;
      },
    };
  };

  static approve: RequestValidatorBuilder = (req) => ({
    fields: {
      paymentId: owi(req.body?.paymentId).string().min(4).required().error("Pi paymentId is required").exec(),
      intentReference: owi(req.body?.intentReference)
        .string()
        .min(6)
        .required()
        .error("intentReference is required")
        .exec(),
    },
  });

  static complete: RequestValidatorBuilder = (req) => ({
    fields: {
      paymentId: owi(req.body?.paymentId).string().min(4).required().error("Pi paymentId is required").exec(),
      txid: owi(req.body?.txid).string().min(4).required().error("Blockchain txid is required").exec(),
    },
  });

  static cancel: RequestValidatorBuilder = (req) => ({
    fields: {
      paymentId: owi(req.body?.paymentId).string().optional().error("paymentId must be a string").exec(),
      intentReference: owi(req.body?.intentReference)
        .string()
        .optional()
        .error("intentReference must be a string")
        .exec(),
    },
  });
}
