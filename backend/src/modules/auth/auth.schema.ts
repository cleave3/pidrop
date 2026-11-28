import { owi } from "owi-validator";
import { RequestValidatorBuilder } from "../../middleware/validator";

export class AuthSchema {
  static signInWithPi: RequestValidatorBuilder = (req) => ({
    fields: {
      accessToken: owi(req.body?.accessToken)
        .string()
        .min(10)
        .required()
        .error("Pi access token must be a valid string of at least 10 characters")
        .exec(),
    },
  });
}
