import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { AuthenticatedUser, IRequest } from "../@types/interfaces";
import { Config } from "../core/config";
import { AppResponse } from "../core/response";
import { HTTP_CODES } from "../core/httpCodes";

interface JwtPayloadShape {
  sub: string | number;
  piUid: string;
  username: string;
}

function extractToken(req: IRequest): string | null {
  const header = req.header("authorization");
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}

function decodeSessionToken(token: string): AuthenticatedUser {
  const decoded = jwt.verify(token, Config.jwtSecret) as JwtPayloadShape;
  return {
    id: Number(decoded.sub),
    piUid: String(decoded.piUid),
    username: String(decoded.username),
  };
}

export const AuthGuard = {
  requireAuth(req: IRequest, res: Response, next: NextFunction): void | Response {
    const token = extractToken(req);
    if (!token) {
      return AppResponse.error({
        res,
        code: HTTP_CODES.UNAUTHORIZED,
        message: "Authentication required. Please sign in with Pi.",
      });
    }

    try {
      req.user = decodeSessionToken(token);
      return next();
    } catch {
      return AppResponse.error({
        res,
        code: HTTP_CODES.UNAUTHORIZED,
        message: "Your Pi session has expired or is invalid. Please sign in again.",
      });
    }
  },

  optionalAuth(req: IRequest, _res: Response, next: NextFunction): void {
    const token = extractToken(req);
    if (token) {
      try {
        req.user = decodeSessionToken(token);
      } catch {
        // Ignore invalid optional tokens on public endpoints.
      }
    }
    next();
  },
};
