import crypto from "node:crypto";
import { NextFunction, Response } from "express";
import { IRequest } from "../@types/interfaces";
import { createOrPropagateTrace, metrics } from "../core/tracing";
import { logger } from "../core/logger";

export function requestContext(req: IRequest, res: Response, next: NextFunction): void {
  const startedAt = performance.now();
  const requestId = (req.header("x-request-id") || crypto.randomUUID()).trim();
  const trace = createOrPropagateTrace(req.header("traceparent"));

  req.requestId = requestId;
  req.traceparent = trace.traceparent;

  res.setHeader("x-request-id", requestId);
  res.setHeader("traceparent", trace.traceparent);

  res.on("finish", () => {
    const durationMs = Number((performance.now() - startedAt).toFixed(2));
    metrics.increment("http_requests_total", {
      method: req.method,
      status: res.statusCode,
    });
    metrics.observeDuration("http_request_duration_ms", durationMs, {
      method: req.method,
      path: req.route?.path || req.path,
    });

    logger.info("HTTP request completed", {
      requestId,
      traceparent: trace.traceparent,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
    });
  });

  next();
}
