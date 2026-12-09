/**
 * Phase 5 authorization demos (requires DB, ingested KB, and seeded dev keys).
 * Usage: AUTH_DEMO_HR_KEY=... AUTH_DEMO_FINANCE_KEY=... AUTH_DEMO_GENERAL_KEY=... npm run auth:demo
 */
import { loadRepoRootEnv } from "@ska/config";

loadRepoRootEnv();

const baseUrl = process.env.VITE_API_BASE_URL ?? "http://127.0.0.1:3001";

type Case = {
  name: string;
  apiKey?: string;
  question: string;
  expectedStatus: number;
};

const cases: Case[] = [
  { name: "no_api_key", question: "annual leave", expectedStatus: 401 },
  {
    name: "invalid_api_key",
    apiKey: "ska_invalid",
    question: "annual leave",
    expectedStatus: 401,
  },
  {
    name: "hr_hr_document",
    apiKey: process.env.AUTH_DEMO_HR_KEY,
    question: "annual leave",
    expectedStatus: 200,
  },
  {
    name: "finance_hr_document_forbidden",
    apiKey: process.env.AUTH_DEMO_FINANCE_KEY,
    question: "annual leave",
    expectedStatus: 404,
  },
  {
    name: "general_finance_forbidden",
    apiKey: process.env.AUTH_DEMO_GENERAL_KEY,
    question: "meal allowance",
    expectedStatus: 404,
  },
  {
    name: "general_all_document",
    apiKey: process.env.AUTH_DEMO_GENERAL_KEY,
    question: "respectful workplace",
    expectedStatus: 200,
  },
];

async function runCase(testCase: Case): Promise<void> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (testCase.apiKey) {
    headers.Authorization = `Bearer ${testCase.apiKey}`;
  }

  const response = await fetch(`${baseUrl}/ask`, {
    method: "POST",
    headers,
    body: JSON.stringify({ question: testCase.question }),
  });

  const body = await response.text();
  console.log(
    JSON.stringify({
      case: testCase.name,
      status: response.status,
      expected: testCase.expectedStatus,
      pass: response.status === testCase.expectedStatus,
      body: body.slice(0, 200),
    }),
  );
}

async function main(): Promise<void> {
  for (const testCase of cases) {
    if (
      testCase.name !== "no_api_key" &&
      testCase.name !== "invalid_api_key" &&
      !testCase.apiKey
    ) {
      console.log(
        JSON.stringify({
          case: testCase.name,
          skipped: true,
          reason: "Set AUTH_DEMO_*_KEY env vars after npm run auth:seed-keys",
        }),
      );
      continue;
    }
    await runCase(testCase);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});