import type { Request } from "express";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { injectDevBrowserApiKey } from "./injectDevBrowserApiKey.js";

function mockReq(body: unknown, headers: Record<string, string> = {}): Request {
  return {
    body,
    header(name: string) {
      const key = name.toLowerCase();
      return headers[key];
    },
    headers: { ...headers },
  } as Request;
}

describe("injectDevBrowserApiKey", () => {
  const env = process.env;

  beforeEach(() => {
    process.env = {
      ...env,
      DEV_BROWSER_API_KEY_DYNAMIC: "true",
      AUTH_DEMO_HR_KEY: "ska_hr_test",
      AUTH_DEMO_FINANCE_KEY: "ska_finance_test",
      AUTH_DEMO_GENERAL_KEY: "ska_general_test",
    };
  });

  afterEach(() => {
    process.env = env;
  });

  it("injects finance key for international meal allowance", () => {
    const req = mockReq({
      question: "What is the daily meal allowance for international travel?",
    });
    const next = vi.fn();
    injectDevBrowserApiKey(req, {} as never, next);
    expect(req.headers.authorization).toBe("Bearer ska_finance_test");
    expect(next).toHaveBeenCalled();
  });

  it("does not override explicit Authorization", () => {
    const req = mockReq(
      { question: "meal allowance international" },
      { authorization: "Bearer ska_explicit" },
    );
    injectDevBrowserApiKey(req, {} as never, vi.fn());
    expect(req.headers.authorization).toBe("Bearer ska_explicit");
  });
});