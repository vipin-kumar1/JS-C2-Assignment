import {
  retrieveRerankedEvidence,
  type AuthenticatedTeamContext,
} from "@ska/knowledge-core";
import {
  buildSectionReranker,
  embedQueryForRetrieval,
} from "../../apps/mcp-server/src/services/retrievalWiring.js";

export async function retrieveForEvaluation(
  question: string,
  auth: AuthenticatedTeamContext,
): Promise<{ topPaths: string[] }> {
  const result = await retrieveRerankedEvidence(question, auth, {
    embedQuery: embedQueryForRetrieval,
    rerankSections: buildSectionReranker(),
  });
  return {
    topPaths: result.evidence.map((row) => row.sectionPath),
  };
}