/**
 * Phase 15 offline evaluation — never loads answer key into production services.
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRepoRootEnv } from "@ska/config";
import { resolveTeamFromApiKey } from "@ska/knowledge-core";
import { createAuthorizedAnswer } from "../../apps/api/src/services/ask.service.js";
import {
  ANSWERABLE_QUESTIONS,
  Q42_SAFE_DISCLOSURE,
  REFUSAL_QUESTIONS,
} from "../../evaluation/datasets/phase15-benchmark.js";
import {
  answerIncludesAll,
  answerLeaksForbidden,
  citationMatches,
  refusalMatchesBenchmark,
} from "../../evaluation/metrics/scoreBenchmark.js";
import { retrieveForEvaluation } from "../../evaluation/runners/retrievalEval.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

type TeamKey = "hr" | "finance" | "general";

function keyForTeam(team: TeamKey): string | undefined {
  const map: Record<TeamKey, string | undefined> = {
    hr: process.env.EVAL_HR_KEY ?? process.env.AUTH_DEMO_HR_KEY,
    finance: process.env.EVAL_FINANCE_KEY ?? process.env.AUTH_DEMO_FINANCE_KEY,
    general: process.env.EVAL_GENERAL_KEY ?? process.env.AUTH_DEMO_GENERAL_KEY,
  };
  return map[team];
}

async function main(): Promise<void> {
  loadRepoRootEnv();

  const report = {
    generatedAt: new Date().toISOString(),
    refusalBenchmark: "I don't know.",
    answerable: [] as Array<Record<string, unknown>>,
    refusals: [] as Array<Record<string, unknown>>,
    supplemental: [] as Array<Record<string, unknown>>,
    summary: {} as Record<string, unknown>,
  };

  let retrievalHits = 0;
  let answerHits = 0;
  let citationHits = 0;

  for (const item of ANSWERABLE_QUESTIONS) {
    const rawKey = keyForTeam(item.team);
    if (!rawKey) {
      report.answerable.push({ id: item.id, skipped: true, reason: "missing API key" });
      continue;
    }
    const auth = await resolveTeamFromApiKey(rawKey);
    if (!auth) {
      report.answerable.push({ id: item.id, skipped: true, reason: "invalid API key" });
      continue;
    }

    const retrieval = await retrieveForEvaluation(item.question, auth);
    const recallHit = retrieval.topPaths.slice(0, 5).some((p) => p.includes(item.retrievalPathIncludes));
    if (recallHit) {
      retrievalHits += 1;
    }

    let answerOk = false;
    let citationOk = false;
    let answerText = "";
    let citations: unknown[] = [];
    let abstained = true;

    try {
      const response = await createAuthorizedAnswer(item.question, auth);
      abstained = false;
      answerText = response.answer;
      citations = response.citations;
      answerOk = answerIncludesAll(answerText, item.answerMustInclude);
      citationOk = citationMatches(response.citations, item.citation);
      if (answerOk) {
        answerHits += 1;
      }
      if (citationOk) {
        citationHits += 1;
      }
    } catch (error) {
      answerText = error instanceof Error ? error.message : "error";
    }

    report.answerable.push({
      id: item.id,
      team: item.team,
      recallAt5: recallHit,
      answerOk,
      citationOk,
      pass: recallHit && answerOk && citationOk && !abstained,
      abstained,
    });
  }

  let abstentionHits = 0;
  for (const item of REFUSAL_QUESTIONS) {
    const rawKey = keyForTeam(item.team);
    if (!rawKey) {
      report.refusals.push({ id: item.id, skipped: true });
      continue;
    }
    const auth = await resolveTeamFromApiKey(rawKey);
    if (!auth) {
      report.refusals.push({ id: item.id, skipped: true });
      continue;
    }

    let message = "";
    let abstained = false;
    try {
      await createAuthorizedAnswer(item.question, auth);
    } catch (error) {
      abstained = true;
      message = error instanceof Error ? error.message : "";
    }
    const benchmarkOk = refusalMatchesBenchmark(message);
    const leaked = answerLeaksForbidden(message, item.forbiddenInAnswer);
    const pass = abstained && benchmarkOk && !leaked;
    if (pass) {
      abstentionHits += 1;
    }
    report.refusals.push({ id: item.id, pass, abstained, benchmarkOk, leaked });
  }

  const q42Key = keyForTeam(Q42_SAFE_DISCLOSURE.team);
  if (q42Key) {
    const auth = await resolveTeamFromApiKey(q42Key);
    if (auth) {
      try {
        const response = await createAuthorizedAnswer(Q42_SAFE_DISCLOSURE.question, auth);
        const pass =
          answerIncludesAll(response.answer, Q42_SAFE_DISCLOSURE.answerMustInclude) &&
          citationMatches(response.citations, Q42_SAFE_DISCLOSURE.citation);
        report.supplemental.push({ id: Q42_SAFE_DISCLOSURE.id, pass });
      } catch {
        report.supplemental.push({ id: Q42_SAFE_DISCLOSURE.id, pass: false });
      }
    }
  }

  const answerableTotal = ANSWERABLE_QUESTIONS.length;
  const refusalTotal = REFUSAL_QUESTIONS.length;
  report.summary = {
    retrievalRecallAt5: retrievalHits / answerableTotal,
    answerAccuracy: answerHits / answerableTotal,
    citationAccuracy: citationHits / answerableTotal,
    fullPassRate:
      report.answerable.filter((row) => row.pass === true).length / answerableTotal,
    abstentionAccuracy: abstentionHits / refusalTotal,
  };

  const outPath = path.join(
    repoRoot,
    "evaluation/reports",
    `phase15-eval-${Date.now()}.json`,
  );
  await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ level: "info", msg: "evaluation_report_written", outPath, summary: report.summary }));
}

main().catch((error: unknown) => {
  console.error(JSON.stringify({ level: "error", msg: "evaluation_failed", detail: error instanceof Error ? error.message : "unknown" }));
  process.exitCode = 1;
});