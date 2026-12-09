/**
 * Part A answer-key check (never ingest this file into RAG).
 */
import { loadRepoRootEnv } from "@ska/config";
import { resolveTeamFromApiKey } from "@ska/knowledge-core";
import { createAuthorizedAnswer } from "../../apps/api/src/services/ask.service.js";

type CiteAlt = { logicalDocumentId: string; sectionPathIncludes: string };

type Case = {
  id: string;
  team: "hr" | "finance" | "general";
  question: string;
  mustInclude: string[];
  mustNotInclude?: string[];
  citationAnyOf: CiteAlt[];
};

const PART_A: Case[] = [
  {
    id: "1",
    team: "hr",
    question: "How many days of annual leave do employees get?",
    mustInclude: ["24"],
    mustNotInclude: ["20 day"],
    citationAnyOf: [{ logicalDocumentId: "hr-leave-policy", sectionPathIncludes: "annual-leave" }],
  },
  {
    id: "2",
    team: "hr",
    question: "How many unused leave days can be carried over, and until when?",
    mustInclude: ["5", "31 march"],
    citationAnyOf: [{ logicalDocumentId: "hr-leave-policy", sectionPathIncludes: "annual-leave" }],
  },
  {
    id: "3",
    team: "hr",
    question: "What is the salary range for Band C?",
    mustInclude: ["90", "130"],
    citationAnyOf: [{ logicalDocumentId: "hr-salary-bands", sectionPathIncludes: "band" }],
  },
  {
    id: "4",
    team: "hr",
    question: "How long does HR have to complete an investigation?",
    mustInclude: ["10"],
    citationAnyOf: [{ logicalDocumentId: "hr-disciplinary-process", sectionPathIncludes: "investigation" }],
  },
  {
    id: "5",
    team: "hr",
    question: "How soon must a lost laptop be reported?",
    mustInclude: ["1 hour", "5000"],
    citationAnyOf: [
      { logicalDocumentId: "all-it-security-handbook", sectionPathIncludes: "device" },
      { logicalDocumentId: "all-employee-handbook", sectionPathIncludes: "113" },
    ],
  },
  {
    id: "6",
    team: "finance",
    question: "What is the daily meal allowance for international travel?",
    mustInclude: ["60"],
    citationAnyOf: [{ logicalDocumentId: "finance-expense-policy", sectionPathIncludes: "meal" }],
  },
  {
    id: "7",
    team: "finance",
    question: "Who must approve a 7,500 USD purchase?",
    mustInclude: ["7,500", "department"],
    citationAnyOf: [{ logicalDocumentId: "finance-budget-approval", sectionPathIncludes: "approval" }],
  },
  {
    id: "8",
    team: "finance",
    question: "How long must financial records be kept?",
    mustInclude: ["7 year"],
    citationAnyOf: [{ logicalDocumentId: "finance-audit-checklist", sectionPathIncludes: "retention" }],
  },
  {
    id: "9",
    team: "finance",
    question: "When can I fly business class?",
    mustInclude: ["6 hour"],
    citationAnyOf: [{ logicalDocumentId: "finance-expense-policy", sectionPathIncludes: "air" }],
  },
  {
    id: "10",
    team: "finance",
    question: "How quickly must a Severity 1 incident be acknowledged?",
    mustInclude: ["5 minute"],
    citationAnyOf: [
      { logicalDocumentId: "all-incident-runbook", sectionPathIncludes: "response" },
      { logicalDocumentId: "all-employee-handbook", sectionPathIncludes: "193" },
    ],
  },
  {
    id: "11",
    team: "general",
    question: "What are the office hours?",
    mustInclude: ["9:30", "18:00"],
    citationAnyOf: [
      { logicalDocumentId: "all-office-holiday-list", sectionPathIncludes: "office-hours" },
      { logicalDocumentId: "all-employee-handbook", sectionPathIncludes: "32-standard-working-hours" },
    ],
  },
  {
    id: "12",
    team: "general",
    question: "How soon must a conflict of interest be declared?",
    mustInclude: ["7 day"],
    citationAnyOf: [
      { logicalDocumentId: "all-code-of-conduct", sectionPathIncludes: "conflicts-of-interest" },
      { logicalDocumentId: "all-employee-handbook", sectionPathIncludes: "176-conflicts" },
    ],
  },
  {
    id: "13",
    team: "general",
    question: "How long must passwords be?",
    mustInclude: ["14"],
    citationAnyOf: [
      { logicalDocumentId: "all-it-security-handbook", sectionPathIncludes: "password" },
      { logicalDocumentId: "all-employee-handbook", sectionPathIncludes: "112" },
    ],
  },
  {
    id: "14",
    team: "general",
    question: "How many paid holidays does the company observe in 2026?",
    mustInclude: ["12"],
    citationAnyOf: [{ logicalDocumentId: "all-office-holiday-list", sectionPathIncludes: "company-holidays" }],
  },
];

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

function includesAll(answer: string, needles: string[]): boolean {
  const hay = norm(answer);
  return needles.every((n) => hay.includes(norm(n)));
}

function citationOk(
  citations: Array<{ logicalDocumentId: string; sectionPath: string; sectionHeading: string; documentTitle: string }>,
  rules: CiteAlt[],
): boolean {
  return citations.some((c) =>
    rules.some(
      (r) =>
        c.logicalDocumentId === r.logicalDocumentId &&
        c.sectionPath.toLowerCase().includes(r.sectionPathIncludes.toLowerCase()),
    ),
  );
}

function key(team: "hr" | "finance" | "general"): string | undefined {
  const m = {
    hr: process.env.AUTH_DEMO_HR_KEY ?? process.env.EVAL_HR_KEY,
    finance: process.env.AUTH_DEMO_FINANCE_KEY ?? process.env.EVAL_FINANCE_KEY,
    general: process.env.AUTH_DEMO_GENERAL_KEY ?? process.env.EVAL_GENERAL_KEY,
  };
  return m[team];
}

async function main(): Promise<void> {
  loadRepoRootEnv();
  const rows: Array<Record<string, unknown>> = [];
  let pass = 0;

  for (const item of PART_A) {
    const rawKey = key(item.team);
    const row: Record<string, unknown> = { id: item.id, team: item.team, question: item.question };
    if (!rawKey) {
      row.status = "SKIP";
      row.reason = "missing API key";
      rows.push(row);
      continue;
    }
    const auth = await resolveTeamFromApiKey(rawKey);
    if (!auth) {
      row.status = "SKIP";
      row.reason = "invalid API key";
      rows.push(row);
      continue;
    }

    try {
      const res = await createAuthorizedAnswer(item.question, auth);
      const answerOk = includesAll(res.answer, item.mustInclude);
      const noBad =
        !item.mustNotInclude ||
        !item.mustNotInclude.some((t) => norm(res.answer).includes(norm(t)));
      const citeOk = citationOk(res.citations, item.citationAnyOf);
      const ok = answerOk && noBad && citeOk;
      if (ok) pass += 1;
      row.status = ok ? "PASS" : "FAIL";
      row.answer = res.answer;
      row.citations = res.citations.map((c) => ({
        title: c.documentTitle,
        heading: c.sectionHeading,
        path: c.sectionPath,
      }));
      if (!answerOk) row.answerMismatch = item.mustInclude;
      if (!citeOk) row.citationMismatch = item.citationAnyOf;
      if (!noBad) row.forbiddenLeak = item.mustNotInclude;
    } catch (e) {
      row.status = "FAIL";
      row.error = e instanceof Error ? e.message : String(e);
    }
    rows.push(row);
  }

  console.log(JSON.stringify({ partA: `${pass}/14`, rows }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});