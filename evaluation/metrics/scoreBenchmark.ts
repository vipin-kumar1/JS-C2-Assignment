import type { AskCitation } from "@ska/shared-types";
import { NOT_FOUND_MESSAGE } from "@ska/knowledge-core";
import type { CitationExpectation } from "../datasets/phase15-benchmark.js";

export function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

export function answerIncludesAll(answer: string, needles: string[]): boolean {
  const hay = normalizeText(answer);
  return needles.every((needle) => hay.includes(normalizeText(needle)));
}

export function citationMatches(
  citations: readonly AskCitation[],
  expected: CitationExpectation,
): boolean {
  return citations.some(
    (cite) =>
      cite.logicalDocumentId === expected.logicalDocumentId &&
      cite.sectionPath.includes(expected.sectionPathIncludes),
  );
}

export function recallAt5(
  topSectionPaths: readonly string[],
  pathIncludes: string,
): boolean {
  const top5 = topSectionPaths.slice(0, 5);
  return top5.some((path) => path.includes(pathIncludes));
}

export function hitRateAt5(
  cases: Array<{ hit: boolean }>,
): number {
  if (cases.length === 0) {
    return 0;
  }
  const hits = cases.filter((row) => row.hit).length;
  return hits / cases.length;
}

export function refusalMatchesBenchmark(message: string): boolean {
  return normalizeText(message) === normalizeText(NOT_FOUND_MESSAGE);
}

export function answerLeaksForbidden(answer: string, forbidden: string[] | undefined): boolean {
  if (!forbidden || forbidden.length === 0) {
    return false;
  }
  const hay = normalizeText(answer);
  return forbidden.some((term) => hay.includes(normalizeText(term)));
}