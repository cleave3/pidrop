import { NextFunction, Request, Response } from "express";

/**
 * Ensures Pi Developer Sandbox embed compatibility per https://developers.minepi.com/agents.md:
 * - Never send X-Frame-Options
 * - Allow frame-ancestors only for 'self', https://*.pinet.com, and https://*.minepi.com
 * - Include https://socialchain.app in connect-src
 */
export function sandboxHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.removeHeader("X-Frame-Options");
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "frame-ancestors 'self' https://*.pinet.com https://*.minepi.com",
      "connect-src 'self' https://socialchain.app https://api.minepi.com",
    ].join("; ")
  );
  next();
}
