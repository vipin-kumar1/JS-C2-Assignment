import type { AuthenticatedTeamContext } from "@ska/knowledge-core";

declare global {
  namespace Express {
    interface Locals {
      authContext?: AuthenticatedTeamContext;
      requestId?: string;
    }
  }
}

export {};