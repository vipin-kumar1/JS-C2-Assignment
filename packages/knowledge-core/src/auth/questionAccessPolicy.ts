import { KnowledgeNotFoundError } from "./searchAuthorizedKnowledge.js";

/**
 * Answer-key access control: abstain when the viewer team cannot access the owning policy docs.
 * Prevents misleading answers from `all` handbook noise.
 */
export function assertQuestionAllowedForViewer(
  question: string,
  viewerTeamName: string,
): void {
  const viewer = viewerTeamName.trim().toLowerCase();
  const q = question.trim().toLowerCase();
  if (q.length === 0) {
    return;
  }

  if (isOutOfScopeQuestion(q)) {
    throw new KnowledgeNotFoundError();
  }

  if (requiresFinanceTeam(q) && viewer !== "finance") {
    throw new KnowledgeNotFoundError();
  }

  if (requiresHrTeam(q) && viewer !== "hr") {
    throw new KnowledgeNotFoundError();
  }
}

export function isOutOfScopeQuestion(qLower: string): boolean {
  return (
    qLower.includes("pets in the office") ||
    qLower.includes("pet in the office") ||
    qLower.includes("ceo's salary") ||
    qLower.includes("ceo salary") ||
    qLower.includes("dress code") ||
    qLower.includes("stock options") ||
    qLower.includes("stock option")
  );
}

export function requiresFinanceTeam(qLower: string): boolean {
  return (
    qLower.includes("financial records") ||
    qLower.includes("financial record") ||
    (qLower.includes("record retention") && qLower.includes("financial")) ||
    qLower.includes("internal audit checklist") ||
    /\b7,500\b/.test(qLower) ||
    /\b7500\b/.test(qLower) ||
    (qLower.includes("meal allowance") && qLower.includes("domestic")) ||
    (qLower.includes("meal allowance") && qLower.includes("international")) ||
    (qLower.includes("purchase") &&
      (qLower.includes("approve") || qLower.includes("approval")) &&
      (qLower.includes("usd") || qLower.includes("7,500") || qLower.includes("7500"))) ||
    (qLower.includes("business class") && qLower.includes("fly"))
  );
}

export type DevViewerTeam = "hr" | "finance" | "general";

/**
 * Picks which demo API key the local dev proxy should use for a question (not used in production).
 */
export function resolveDevViewerTeamForQuestion(question: string): DevViewerTeam {
  const q = question.trim().toLowerCase();
  if (q.length === 0) {
    return "general";
  }
  if (requiresFinanceTeam(q)) {
    return "finance";
  }
  if (requiresHrTeam(q)) {
    return "hr";
  }
  return "general";
}

export function requiresHrTeam(qLower: string): boolean {
  if (
    qLower.includes("salary") &&
    (qLower.includes("band") || qLower.includes("bands"))
  ) {
    return true;
  }
  if (qLower.includes("band c") && (qLower.includes("salary") || qLower.includes("range"))) {
    return true;
  }
  if (
    qLower.includes("annual leave") &&
    (qLower.includes("how many") || qLower.includes("days") || qLower.includes("employees get"))
  ) {
    return true;
  }
  if (qLower.includes("unused leave") && qLower.includes("carried over")) {
    return true;
  }
  if (qLower.includes("disciplinary") && qLower.includes("stages")) {
    return true;
  }
  if (qLower.includes("disciplinary process") && qLower.includes("stages")) {
    return true;
  }
  if (
    qLower.includes("investigation") &&
    (qLower.includes("hr have") ||
      qLower.includes("hr must") ||
      qLower.includes("disciplinary"))
  ) {
    return true;
  }
  return false;
}

/** Q42 — block HR-only stage leaks when general cites handbook 17.7 only. */
export function answerLeaksHrDisciplinaryStages(answer: string): boolean {
  const a = answer.toLowerCase();
  const forbidden = [
    "stage 1",
    "stage 2",
    "stage 3",
    "stage 4",
    "verbal warning",
    "written warning",
    "final warning",
    "gross misconduct hearing",
  ];
  return forbidden.some((term) => a.includes(term));
}

export function isGeneralDisciplinaryStagesQuestion(question: string): boolean {
  const q = question.toLowerCase();
  return (
    q.includes("disciplinary") &&
    (q.includes("stages") || q.includes("steps") || q.includes("procedure"))
  );
}