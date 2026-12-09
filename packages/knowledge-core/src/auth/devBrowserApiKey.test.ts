import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  resolveDevBrowserApiKeyForOwnerTeam,
  resolveDevBrowserApiKeyForQuestion,
} from "./devBrowserApiKey.js";

describe("resolveDevBrowserApiKeyForOwnerTeam", () => {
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

  it("maps hr owner team to HR demo key", () => {
    expect(resolveDevBrowserApiKeyForOwnerTeam("hr")).toBe("ska_hr_test");
  });

  it("maps finance owner team to finance demo key", () => {
    expect(resolveDevBrowserApiKeyForOwnerTeam("finance")).toBe(
      "ska_finance_test",
    );
  });

  it("maps all owner team to general demo key", () => {
    expect(resolveDevBrowserApiKeyForOwnerTeam("all")).toBe("ska_general_test");
  });

  it("still resolves finance questions via question router", () => {
    expect(
      resolveDevBrowserApiKeyForQuestion(
        "What is the daily meal allowance for international travel?",
      ),
    ).toBe("ska_finance_test");
  });
});