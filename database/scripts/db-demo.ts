import { loadRepoRootEnv } from "@ska/config";
import {
  checkDatabaseConnectivity,
  closePool,
  insertDemoKnowledgeRecords,
  readDocumentWithSections,
} from "@ska/knowledge-core";

async function main(): Promise<void> {
  loadRepoRootEnv();

  const health = await checkDatabaseConnectivity();
  if (health.status !== "ok") {
    throw new Error(health.error ?? "Database is not reachable");
  }

  const inserted = await insertDemoKnowledgeRecords();
  const readBack = await readDocumentWithSections(inserted.documentId);

  await closePool();

  console.log(
    JSON.stringify(
      {
        level: "info",
        msg: "db_demo_ok",
        inserted,
        readBack,
      },
      null,
      2,
    ),
  );
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "db_demo_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  process.exitCode = 1;
});