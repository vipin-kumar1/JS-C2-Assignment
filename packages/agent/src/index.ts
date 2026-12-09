import type { ChatMessage, ChatResponse } from "@ska/shared-types";
import type { AskWorkflowDeps } from "./workflow/askWorkflowDeps.js";
import { runAskWorkflow, type AskWorkflowResult } from "./workflow/runAskWorkflow.js";

export type AgentRuntimeStatus = "langgraph";

export {
  createAskWorkflow,
} from "./workflow/createAskWorkflow.js";
export { runAskWorkflow, type AskWorkflowResult } from "./workflow/runAskWorkflow.js";
export type { AskWorkflowDeps } from "./workflow/askWorkflowDeps.js";
export { AskStateAnnotation, type AskGraphState } from "./workflow/askState.js";

/**
 * LangGraph-backed orchestration: retrieval, rerank, relevance, optional rewrite, RAG answer.
 */
export class AgentOrchestrator {
  readonly status: AgentRuntimeStatus = "langgraph";

  constructor(private readonly deps: AskWorkflowDeps) {}

  async ask(question: string): Promise<AskWorkflowResult> {
    return runAskWorkflow(question, this.deps);
  }

  /** Legacy chat-shaped entry for callers expecting ChatResponse. */
  async run(messages: ChatMessage[]): Promise<ChatResponse> {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const question = lastUser?.content?.trim() ?? "";
    if (!question) {
      return {
        message: { role: "assistant", content: "Please provide a question." },
      };
    }
    const result = await this.ask(question);
    if (result.outcome === "abstained") {
      return {
        message: {
          role: "assistant",
          content: "No matching knowledge found for your question.",
        },
      };
    }
    return {
      message: { role: "assistant", content: result.answer },
    };
  }
}