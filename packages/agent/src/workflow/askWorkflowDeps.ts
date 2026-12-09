import type { AuthenticatedTeamContext } from "@ska/knowledge-core";
import type { QueryEmbeddingGenerator, SectionReranker } from "@ska/knowledge-core";
import type { RagSynthesizeFn } from "@ska/knowledge-core";

export type AskWorkflowDeps = {
  /** Set by API middleware — never by the LLM. */
  auth: AuthenticatedTeamContext;
  embedQuery: QueryEmbeddingGenerator;
  rerankSections: SectionReranker;
  synthesizeAnswer: RagSynthesizeFn;
  rewriteQuery: (question: string) => Promise<string>;
};