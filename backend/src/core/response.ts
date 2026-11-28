import { Response } from "express";

interface SuccessPayload {
  res: Response;
  code?: number;
  message?: string;
  data?: unknown;
}

interface ErrorPayload {
  res: Response;
  code?: number;
  message?: string;
  data?: unknown;
}

export const AppResponse = {
  success({ res, code = 200, message = "OK", data = null }: SuccessPayload): Response {
    return res.status(code).json({
      success: true,
      message,
      data,
    });
  },
  error({ res, code = 500, message = "An unexpected error occurred", data = null }: ErrorPayload): Response {
    return res.status(code).json({
      success: false,
      message,
      data,
    });
  },
};
