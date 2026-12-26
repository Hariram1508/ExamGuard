import type { Request, Response, NextFunction } from "express";

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

/** Simple in-memory sliding-window rate limiter keyed by client IP and path prefix. */
export function createRateLimiter({ windowMs, max, message }: RateLimitOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `${req.ip || "unknown"}:${req.baseUrl || req.path}`;
    const recent = (hits.get(key) || []).filter((ts) => now - ts < windowMs);

    if (recent.length >= max) {
      res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
      return res.status(429).json({
        message: message || "Too many requests, please try again shortly.",
      });
    }

    recent.push(now);
    hits.set(key, recent);

    // Opportunistic cleanup so memory stays bounded.
    if (hits.size > 5000) {
      for (const [k, timestamps] of hits) {
        if (timestamps.every((ts) => now - ts >= windowMs)) {
          hits.delete(k);
        }
      }
    }

    next();
  };
}
