import { Response } from "express";
import { IRequest } from "../@types/interfaces";
import { AppResponse } from "../core/response";
import { logger } from "../core/logger";
import { HTTP_CODES } from "../core/httpCodes";
import { AppError } from "../core/utils";

type ControllerMethod = (req: IRequest) => Promise<unknown>;

function sanitizeErrorStatus(error: unknown): number {
  const code = (error as { code?: unknown })?.code;
  if (typeof code === "number" && code >= 400 && code <= 599) {
    return code;
  }
  return HTTP_CODES.INTERNAL_SERVER_ERROR;
}

function isSqliteConstraintError(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  return typeof code === "string" && code.startsWith("SQLITE_CONSTRAINT");
}

export const handleRequest = (serviceMethod: ControllerMethod, defaultCode: number = HTTP_CODES.OK) => {
  return async (req: IRequest, res: Response): Promise<Response> => {
    try {
      const result = await serviceMethod(req);

      if (typeof result === "string") {
        return AppResponse.success({ res, code: defaultCode, message: result });
      }

      if (result && typeof result === "object" && "data" in result) {
        const typed = result as { data: unknown; message?: string; code?: number };
        return AppResponse.success({
          res,
          code: typed.code || defaultCode,
          message: typed.message || "OK",
          data: typed.data,
        });
      }

      return AppResponse.success({ res, code: defaultCode, data: result });
    } catch (error) {
      if (isSqliteConstraintError(error)) {
        logger.warn("Database constraint violation", {
          requestId: req.requestId,
          traceparent: req.traceparent,
          error,
        });
        return AppResponse.error({
          res,
          code: HTTP_CODES.CONFLICT,
          message: "A record with these details already exists or violates a data constraint.",
        });
      }

      const statusCode = sanitizeErrorStatus(error);
      const isUnexpectedInternal = !(error instanceof AppError) && statusCode >= 500;
      logger.error("Request handler error", {
        requestId: req.requestId,
        traceparent: req.traceparent,
        statusCode,
        error,
      });

      const message = isUnexpectedInternal
        ? "An unexpected server error occurred. Please try again later."
        : (error as Error).message || "Request failed";

      const data = isUnexpectedInternal ? null : (error as { data?: unknown })?.data ?? null;
      return AppResponse.error({ res, code: statusCode, message, data });
    }
  };
};
