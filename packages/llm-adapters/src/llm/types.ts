export type LlmGenerateAnswerResult = {
  answer: string;
  citedSectionIds: string[];
  abstain: boolean;
};

export interface LlmProvider {
  readonly providerName: string;
  readonly model: string;

  /**
   * Synthesize an answer from pre-built prompts (no database access).
   * Caller supplies evidence in userPrompt; model must cite section ids only.
   */
  generateAnswer(params: {
    question: string;
    systemPrompt: string;
    userPrompt: string;
  }): Promise<LlmGenerateAnswerResult>;

  rewriteQuery(question: string): Promise<string>;

  evaluateRelevance(question: string, passage: string): Promise<number>;
}