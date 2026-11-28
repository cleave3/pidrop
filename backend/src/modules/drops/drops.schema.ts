import { owi } from "owi-validator";
import { RequestValidatorBuilder, ValidationIssue } from "../../middleware/validator";

export const DROP_CATEGORIES = ["Guides", "Templates", "Assets", "Prompts", "Tools"] as const;

export class DropsSchema {
  static listDrops: RequestValidatorBuilder = (req) => ({
    fields: {
      category: owi(req.query?.category).string().optional().error("Category must be a string").exec(),
      q: owi(req.query?.q).string().optional().error("Search query must be a string").exec(),
    },
  });

  static dropIdParam: RequestValidatorBuilder = (req) => ({
    fields: {
      id: owi(req.params?.id).string().min(1).required().error("Drop ID is required").exec(),
    },
  });

  static createDrop: RequestValidatorBuilder = (req) => {
    const body = req.body || {};
    return {
      fields: {
        title: owi(body.title).string().min(3).max(90).required().error("Title must be 3–90 characters").exec(),
        tagline: owi(body.tagline).string().min(8).max(160).required().error("Tagline must be 8–160 characters").exec(),
        description: owi(body.description)
          .string()
          .min(16)
          .max(2000)
          .required()
          .error("Description must be 16–2000 characters")
          .exec(),
        category: owi(body.category).string().required().error("Category is required").exec(),
        pricePi: owi(body.pricePi).number().required().error("Price in Pi must be a number").exec(),
        previewExcerpt: owi(body.previewExcerpt)
          .string()
          .min(10)
          .max(320)
          .required()
          .error("Preview excerpt must be 10–320 characters")
          .exec(),
        fileName: owi(body.fileName).string().min(3).max(80).required().error("File name is required").exec(),
        fileContent: owi(body.fileContent)
          .string()
          .min(10)
          .max(100000)
          .required()
          .error("Digital asset content must be at least 10 characters")
          .exec(),
      },
      refine: () => {
        const issues: ValidationIssue[] = [];
        if (!DROP_CATEGORIES.includes(body.category)) {
          issues.push({
            field: "category",
            message: `Category must be one of: ${DROP_CATEGORIES.join(", ")}`,
          });
        }
        if (typeof body.pricePi !== "number" || !Number.isFinite(body.pricePi) || body.pricePi <= 0) {
          issues.push({ field: "pricePi", message: "Price in Pi must be greater than 0" });
        } else if (body.pricePi > 10000) {
          issues.push({ field: "pricePi", message: "Price in Pi cannot exceed 10,000 Pi" });
        }
        return issues;
      },
    };
  };
}
