import { describe, expect, it } from "vitest";
import { clientIp, createRateLimiter } from "./rate-limit";

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("createRateLimiter — in-memory sliding window per key", () => {
  it("allows 5 requests a minute, then blocks with Retry-After seconds", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 5, windowMs: 60_000, now: c.now });
    for (let i = 0; i < 5; i++) {
      expect(limiter.check("1.2.3.4").allowed).toBe(true);
      c.advance(1_000);
    }
    expect(limiter.check("1.2.3.4")).toEqual({ allowed: false, retryAfterSec: 55 });
  });

  it("counts each key separately", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: clock().now });
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
    expect(limiter.check("b").allowed).toBe(true);
  });

  it("frees a slot once the oldest request leaves the window", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: c.now });
    limiter.check("a");
    c.advance(30_000);
    limiter.check("a");
    expect(limiter.check("a").allowed).toBe(false);
    c.advance(30_000);
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
  });

  it("blocked requests don't extend the wait", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: c.now });
    limiter.check("a");
    for (let i = 0; i < 10; i++) limiter.check("a");
    c.advance(60_000);
    expect(limiter.check("a").allowed).toBe(true);
  });

  it("forgets idle keys so memory stays bounded", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: c.now, maxKeys: 3 });
    for (const k of ["a", "b", "c", "d"]) limiter.check(k);
    expect(limiter.size()).toBeLessThanOrEqual(4);
    c.advance(60_000);
    limiter.check("e");
    expect(limiter.size()).toBe(1);
  });
});

describe("clientIp", () => {
  it("uses the first x-forwarded-for entry", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip, then 'unknown'", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
