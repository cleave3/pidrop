import crypto from "node:crypto";
import { logger } from "./logger";

interface TraceContext {
  traceId: string;
  spanId: string;
  traceparent: string;
}

const TRACEPARENT_PATTERN = /^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$/i;

export function createOrPropagateTrace(incomingHeader?: string): TraceContext {
  const match = incomingHeader ? TRACEPARENT_PATTERN.exec(incomingHeader.trim()) : null;
  const traceId = match ? match[1].toLowerCase() : crypto.randomBytes(16).toString("hex");
  const spanId = crypto.randomBytes(8).toString("hex");
  return {
    traceId,
    spanId,
    traceparent: `00-${traceId}-${spanId}-01`,
  };
}

class MetricsRegistry {
  private readonly counters = new Map<string, number>();
  private readonly durationSamples = new Map<string, number[]>();

  increment(name: string, labels: Record<string, string | number> = {}): void {
    const key = this.formatKey(name, labels);
    this.counters.set(key, (this.counters.get(key) || 0) + 1);
  }

  observeDuration(name: string, durationMs: number, labels: Record<string, string | number> = {}): void {
    const key = this.formatKey(name, labels);
    const list = this.durationSamples.get(key) || [];
    list.push(Number(durationMs.toFixed(2)));
    if (list.length > 500) list.shift();
    this.durationSamples.set(key, list);
  }

  snapshot(): { counters: Record<string, number>; histograms: Record<string, { count: number; avgMs: number }> } {
    const counters: Record<string, number> = {};
    for (const [k, v] of this.counters.entries()) counters[k] = v;

    const histograms: Record<string, { count: number; avgMs: number }> = {};
    for (const [k, samples] of this.durationSamples.entries()) {
      const sum = samples.reduce((acc, n) => acc + n, 0);
      histograms[k] = {
        count: samples.length,
        avgMs: samples.length ? Number((sum / samples.length).toFixed(2)) : 0,
      };
    }
    return { counters, histograms };
  }

  private formatKey(name: string, labels: Record<string, string | number>): string {
    const entries = Object.entries(labels).sort(([a], [b]) => a.localeCompare(b));
    if (!entries.length) return name;
    return `${name}{${entries.map(([k, v]) => `${k}=${v}`).join(",")}}`;
  }
}

export const metrics = new MetricsRegistry();

export async function withSpan<T>(
  name: string,
  traceparent: string | undefined,
  fn: () => Promise<T>
): Promise<T> {
  const startedAt = performance.now();
  try {
    const result = await fn();
    const durationMs = performance.now() - startedAt;
    metrics.observeDuration("span_duration_ms", durationMs, { span: name, status: "ok" });
    logger.debug("Span completed", { span: name, traceparent, durationMs: Number(durationMs.toFixed(2)) });
    return result;
  } catch (error) {
    const durationMs = performance.now() - startedAt;
    metrics.observeDuration("span_duration_ms", durationMs, { span: name, status: "error" });
    logger.warn("Span failed", { span: name, traceparent, durationMs: Number(durationMs.toFixed(2)), error });
    throw error;
  }
}
