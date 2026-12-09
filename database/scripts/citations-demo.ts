/**
 * Phase 11 — handbook citation trace + invalid citation rejection.
 */
import { loadRepoRootEnv } from "@ska/config";
import { closePool, validateAnswerCitations } from "@ska/knowledge-core";
import type { EvidenceSectionHit } from "@ska/knowledge-core";

loadRepoRootEnv();

const handbookHit: EvidenceSectionHit = {
  sectionId: "handbook-sec-demo",
  documentId: "00000000-0000-4000-8000-000000000099",
  logicalDocumentId: "all-employee-handbook",
  content:
    "The office is open from 9:30 to 18:00, Monday to Friday. Core collaboration hours are 11:00 to 16:00.",
  sectionPath: "1-welcome-and-company-overview/what-are-the-office-hours",
  sectionTitle: "What are the office hours?",
  documentTitle: "Employee Handbook 2026",
  ownerTeamName: "all",
  chunkIndex: 0,
  vectorScore: 0.8,
  keywordScore: 1,
  combinedScore: 0.85,
  sources: ["keyword"],
  relevanceScore: 0.85,
  retrievalRank: 1,
  rerankRank: 1,
};

const valid = validateAnswerCitations({
  evidence: [handbookHit],
  modelResult: {
    answer: "Office hours are 9:30 to 18:00 on weekdays.",
    citedSectionIds: ["handbook-sec-demo"],
    abstain: false,
  },
  answer: "Office hours are 9:30 to 18:00 on weekdays.",
});

const invalid = validateAnswerCitations({
  evidence: [handbookHit],
  modelResult: {
    answer: "Trust me, unlimited leave.",
    citedSectionIds: ["fake-section-id-llm-made-up"],
    abstain: false,
  },
  answer: "Trust me, unlimited leave.",
});

async function main(): Promise<void> {
  const refOk =
    valid.valid &&
    (valid.citations[0]?.sectionReference.includes("office hours") ||
      valid.citations[0]?.sectionReference.includes("What are"));

  console.log(
    JSON.stringify(
      {
        handbook_valid: valid,
        invented_id_rejected: invalid,
        pass: valid.valid && invalid.valid === false && refOk,
      },
      null,
      2,
    ),
  );

  await closePool();
}

main().catch(async (error: unknown) => {
  console.error(error);
  await closePool();
  process.exitCode = 1;
});