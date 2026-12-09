import type { Request } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEV_VIEWER_TEAM_HEADER } from "@ska/knowledge-core";
import { injectDevSectionApiKey } from "./injectDevSectionApiKey.js";

function mockReq(headers: Record<string, string> = {}): Request {
  return {
    header(name: string) {
      return headers[name.toLowerCase()];
    },
    headers: { ...headers },
  } as Request;
}

describe("injectDevSectionApiKey", () => {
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

  it("overrides proxy general key when owner team header is hr", () => {
    const req = mockReq({
      authorization: "Bearer ska_general_test",
      [DEV_VIEWER_TEAM_HEADER]: "hr",
    });
    const next = vi.fn();
    injectDevSectionApiKey(req, {} as never, next);
    expect(req.headers.authorization).toBe("Bearer ska_hr_test");
    expect(next).toHaveBeenCalled();
  });
});