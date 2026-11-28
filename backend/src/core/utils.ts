import { HTTP_CODES } from "./httpCodes";

export class AppError extends Error {
  public readonly code: number;
  public readonly data: unknown;

  constructor(code: number, message: string, data: unknown = null) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.data = data;
  }
}

export function throwError(
  message: string,
  code: number = HTTP_CODES.BAD_REQUEST,
  data: unknown = null
): never {
  throw new AppError(code, message, data);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
