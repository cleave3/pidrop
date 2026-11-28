import { NextFunction, Response } from "express";
import { owi, validate as owiValidate } from "owi-validator";
import { IRequest } from "../@types/interfaces";
import { HTTP_CODES } from "../core/httpCodes";
import { AppResponse } from "../core/response";

export interface ValidationIssue {
  field: string;
  message: string;
}

type OwiFieldResult = ReturnType<ReturnType<typeof owi>["exec"]>;

export type RequestValidatorBuilder = (req: IRequest) => {
  fields: Record<string, OwiFieldResult>;
  refine?: () => ValidationIssue[];
};

export const validate = (buildSpec: RequestValidatorBuilder) => {
  return (req: IRequest, res: Response, next: NextFunction): void | Response => {
    const spec = buildSpec(req);
    const result = owiValidate(spec.fields);
    const issues: ValidationIssue[] = [...(result.errors || [])];

    if (spec.refine) {
      issues.push(...spec.refine());
    }

    if (!result.isValid || issues.length > 0) {
      return AppResponse.error({
        res,
        code: HTTP_CODES.UNPROCESSABLE_ENTITY,
        message: issues[0]?.message || "Invalid request payload.",
        data: { issues },
      });
    }

    return next();
  };
};
