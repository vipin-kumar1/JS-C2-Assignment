import { loadRepoRootEnv } from "@ska/config";
import { resolveTeamFromApiKey } from "@ska/knowledge-core";
import { createAuthorizedAnswer } from "../../apps/api/src/services/ask.service.js";

async function main(): Promise<void> {
  loadRepoRootEnv();
  const question =
    process.argv[2] ?? "How soon must a conflict of interest be declared?";
  const team = (process.argv[3] ?? "general") as "hr" | "finance" | "general";
  const rawKey =
    team === "finance"
      ? process.env.AUTH_DEMO_FINANCE_KEY ?? process.env.EVAL_FINANCE_KEY
      : team === "hr"
        ? process.env.AUTH_DEMO_HR_KEY ?? process.env.EVAL_HR_KEY
        : process.env.AUTH_DEMO_GENERAL_KEY ?? process.env.EVAL_GENERAL_KEY;
  if (!rawKey) throw new Error("missing general key");
  const auth = await resolveTeamFromApiKey(rawKey);
  if (!auth) throw new Error("invalid key");
  const res = await createAuthorizedAnswer(question, auth);
  console.log(JSON.stringify(res, null, 2));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});