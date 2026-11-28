import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import { Config } from "./core/config";
import { HTTP_CODES } from "./core/httpCodes";
import { logger } from "./core/logger";
import { AppResponse } from "./core/response";
import { metrics } from "./core/tracing";
import { requestContext } from "./middleware/requestContext";
import { sandboxHeaders } from "./middleware/sandboxHeaders";
import { getDatabase } from "./models/database";
import v1Routes from "./routes/v1Routes";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(sandboxHeaders);
  app.use(requestContext);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (Config.corsAllowedOrigins.includes(origin) || origin.endsWith(".minepi.com") || origin.endsWith(".pinet.com")) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS policy"));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "256kb" }));

  app.get("/health", (_req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const row = db.prepare("SELECT 1 as ok").get() as { ok: number };
      return AppResponse.success({
        res,
        message: "PiDrop API healthy",
        data: {
          status: row.ok === 1 ? "ok" : "degraded",
          environment: Config.nodeEnv,
          piApiKeyConfigured: Boolean(Config.piNetworkApiKey),
        },
      });
    } catch (error) {
      logger.error("Health check failed", { error });
      return AppResponse.error({
        res,
        code: HTTP_CODES.SERVICE_UNAVAILABLE,
        message: "Database health check failed",
      });
    }
  });

  app.get("/metrics", (_req: Request, res: Response) => {
    return AppResponse.success({
      res,
      message: "Metrics snapshot",
      data: metrics.snapshot(),
    });
  });

  app.use("/api/v1", v1Routes);

  app.use((_req: Request, res: Response) => {
    return AppResponse.error({
      res,
      code: HTTP_CODES.NOT_FOUND,
      message: "API route not found",
    });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error("Unhandled Express middleware error", { error: err });
    return AppResponse.error({
      res,
      code: HTTP_CODES.BAD_REQUEST,
      message: err.message || "Bad request",
    });
  });

  return app;
}
