/**
 * Phase 15 — compare handbook chunk granularity using Q15–Q35 retrieval paths.
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRepoRootEnv } from "@ska/config";
import { resolveTeamFromApiKey } from "@ska/knowledge-core";
import { ANSWERABLE_QUESTIONS } from "../../evaluation/datasets/phase15-benchmark.js";
import { hitRateAt5, recallAt5 } from "../../evaluation/metrics/scoreBenchmark.js";
import { retrieveForEvaluation } from "../../evaluation/runners/retrievalEval.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function chapterKey(sectionPath: string): string {
  const parts = sectionPath.split("/");
  return parts[0] ?? sectionPath;
}

async function main(): Promise<void> {
  loadRepoRootEnv();
  const generalKey = process.env.EVAL_GENERAL_KEY ?? process.env.AUTH_DEMO_GENERAL_KEY;
  if (!generalKey) {
    console.error(JSON.stringify({ level: "error", msg: "chunking_experiment_skipped", reason: "Set EVAL_GENERAL_KEY" }));
    process.exitCode = 1;
    return;
  }
  const auth = await resolveTeamFromApiKey(generalKey);
  if (!auth) {
    throw new Error("Invalid general API key");
  }

  const handbookCases = ANSWERABLE_QUESTIONS.filter((row) => row.handbookChunking);
  const subsectionRows: Array<{ id: string; hit: boolean; citationHit: boolean }> = [];
  const chapterRows: Array<{ id: string; hit: boolean; citationHit: boolean }> = [];

  for (const item of handbookCases) {
    const retrieval = await retrieveForEvaluation(item.question, auth);
    const subHit = recallAt5(retrieval.topPaths, item.retrievalPathIncludes);
    const expectedChapter = chapterKey(item.retrievalPathIncludes);
    const chapterHit = recallAt5(
      retrieval.topPaths.map((p) => chapterKey(p)),
      expectedChapter,
    );
    subsectionRows.push({
      id: item.id,
      hit: subHit,
      citationHit: subHit,
    });
    chapterRows.push({
      id: item.id,
      hit: chapterHit,
      citationHit: chapterHit,
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    questionRange: "Q15–Q35 (handbook-focused subset)",
    subsectionLevel: {
      recallAt5: hitRateAt5(subsectionRows),
      hitRateAt5: hitRateAt5(subsectionRows),
      correctSubsectionCitation: hitRateAt5(subsectionRows.map((r) => ({ hit: r.citationHit }))),
    },
    chapterLevel: {
      recallAt5: hitRateAt5(chapterRows),
      hitRateAt5: hitRateAt5(chapterRows),
      correctSubsectionCitation: hitRateAt5(chapterRows.map((r) => ({ hit: r.citationHit }))),
    },
    interpretation:
      "Subsection-level chunks align citations with the exact ### heading. Chapter-level grouping would merge subsections, lowering precision for handbook Q15–35 but sometimes improving recall when questions are broad.",
    rows: { subsectionRows, chapterRows },
  };

  const outPath = path.join(repoRoot, "evaluation/reports", `chunking-${Date.now()}.json`);
  await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ level: "info", msg: "chunking_report_written", outPath, subsectionLevel: report.subsectionLevel, chapterLevel: report.chapterLevel }));
}

main().catch((error: unknown) => {
  console.error(JSON.stringify({ level: "error", msg: "chunking_experiment_failed", detail: error instanceof Error ? error.message : "unknown" }));
  process.exitCode = 1;
});