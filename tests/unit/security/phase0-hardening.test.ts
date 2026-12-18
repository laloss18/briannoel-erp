import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { assertSameOriginMutation, buildSecureCookieOptions } from "@/lib/security/csrf";
import { logInfo } from "@/lib/observability/logger";

describe("Phase 0 Security Hardening — CSRF & Cookie Options", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("blocks cross-site requests via Sec-Fetch-Site before auth", () => {
    const req = new NextRequest("https://erp.briannoel.com/api/admin/users", {
      method: "POST",
      headers: {
        "sec-fetch-site": "cross-site",
        origin: "https://erp.briannoel.com",
        "content-type": "application/json",
      },
      body: JSON.stringify({}),
    });

    const res = assertSameOriginMutation(req);
    expect(res).not.toBeNull();
    expect(res?.status).toBe(403);
    expect(res?.headers.get("vary")).toContain("Sec-Fetch-Site");
  });

  it("blocks mismatched Origin header on mutations", () => {
    const req = new NextRequest("https://erp.briannoel.com/api/admin/users", {
      method: "POST",
      headers: {
        "sec-fetch-site": "same-origin",
        origin: "https://evil.example.com",
        "content-type": "application/json",
      },
      body: JSON.stringify({}),
    });

    const res = assertSameOriginMutation(req);
    expect(res).not.toBeNull();
    expect(res?.status).toBe(403);
  });

  it("rejects non-JSON Content-Type with 415 on JSON mutations", () => {
    const req = new NextRequest("https://erp.briannoel.com/api/admin/users", {
      method: "POST",
      headers: {
        "sec-fetch-site": "same-origin",
        origin: "https://erp.briannoel.com",
        "content-type": "text/plain",
      },
      body: "{}",
    });

    const res = assertSameOriginMutation(req);
    expect(res).not.toBeNull();
    expect(res?.status).toBe(415);
  });

  it("allows valid same-origin JSON mutations", () => {
    const req = new NextRequest("https://erp.briannoel.com/api/admin/users", {
      method: "POST",
      headers: {
        "sec-fetch-site": "same-origin",
        origin: "https://erp.briannoel.com",
        "content-type": "application/json",
      },
      body: JSON.stringify({ name: "Test" }),
    });

    const res = assertSameOriginMutation(req);
    expect(res).toBeNull();
  });

  it("enforces Secure and SameSite=Lax on cookies in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const opts = buildSecureCookieOptions({ maxAge: 3600 });
    expect(opts.secure).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.maxAge).toBe(3600);
  });
});

describe("Phase 0 Structured Logger — PII & Secret Redaction", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("redacts secrets and masks PII in structured JSON logs", () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    logInfo("auth.test_event", {
      requestId: "req-123",
      password: "SuperSecretPassword123!",
      temporaryPassword: "TempPassword999",
      email: "luis.admin@briannoel.com",
      phone: "04141234567",
      nested: {
        authorization: "Bearer eyJabc",
      },
    });

    expect(infoSpy).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(String(infoSpy.mock.calls[0]?.[0]));
    expect(payload.event).toBe("auth.test_event");
    expect(payload.requestId).toBe("req-123");
    expect(payload.password).toBe("[REDACTED]");
    expect(payload.temporaryPassword).toBe("[REDACTED]");
    expect(payload.nested.authorization).toBe("[REDACTED]");
    expect(payload.email).toBe("lu***@briannoel.com");
    expect(payload.phone).toBe("04***67");
  });
});
