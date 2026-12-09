import { loadRepoRootEnv } from "@ska/config";
import { describe, expect, it } from "vitest";
import {
  insertDemoKnowledgeRecords,
  readDocumentWithSections,
} from "./knowledgeRecords.js";
import { closePool } from "./pool.js";

const runDbTests = process.env.RUN_DB_TESTS === "1";

describe.runIf(runDbTests)("knowledgeRecords (integration)", () => {
  loadRepoRootEnv();

  it("inserts and reads a document with sections", async () => {
    const inserted = await insertDemoKnowledgeRecords();
    const readBack = await readDocumentWithSections(inserted.documentId);

    expect(readBack.document).not.toBeNull();
    expect(readBack.document?.title).toBe("Annual Leave Policy");
    expect(readBack.document?.isCurrentVersion).toBe(true);
    expect(readBack.sections).toHaveLength(1);
    expect(readBack.sections[0]?.sectionTitle).toBe("Entitlement");

    await closePool();
  });
});