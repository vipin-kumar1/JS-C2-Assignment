import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRepoRootEnv } from "@ska/config";
import {
  closePool,
  getDefaultKnowledgeBaseDir,
  ingestAllKnowledgeBaseMarkdown,
  ingestKnowledgeMarkdownFile,
} from "@ska/knowledge-core";

loadRepoRootEnv();

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const args = process.argv.slice(2);
const fileFlagIndex = args.indexOf("--file");
const singleFile = fileFlagIndex >= 0 ? args[fileFlagIndex + 1] : undefined;
const dryRun = args.includes("--dry-run");

async function printPreview(fileName: string): Promise<void> {
  const knowledgeBaseDir = getDefaultKnowledgeBaseDir(repoRoot);
  const result = await ingestKnowledgeMarkdownFile(knowledgeBaseDir, fileName, {
    dryRun: true,
  });

  if ("chunks" in result) {
    console.log(
      JSON.stringify(
        {
          level: "info",
          msg: "ingest_preview",
          originalFile: fileName,
          frontMatter: result.frontMatter,
          sections: result.sections,
          chunks: result.chunks,
        },
        null,
        2,
      ),
    );
  }
}

async function main(): Promise<void> {
  const knowledgeBaseDir = getDefaultKnowledgeBaseDir(repoRoot);

  if (dryRun && singleFile) {
    await printPreview(singleFile);
    await closePool();
    return;
  }

  if (singleFile) {
    await printPreview(singleFile);
    const persisted = await ingestKnowledgeMarkdownFile(
      knowledgeBaseDir,
      singleFile,
    );
    if ("documentId" in persisted) {
      console.log(
        JSON.stringify(
          {
            level: "info",
            msg: "ingest_single_ok",
            sourceFile: singleFile,
            documentId: persisted.documentId,
            sectionRowCount: persisted.sectionRowCount,
            isCurrentVersion: persisted.isCurrentVersion,
            logicalDocumentId: persisted.preview.frontMatter.docId,
            version: persisted.preview.frontMatter.version,
          },
          null,
          2,
        ),
      );
    }
    await closePool();
    return;
  }

  const results = await ingestAllKnowledgeBaseMarkdown(repoRoot);
  console.log(
    JSON.stringify(
      {
        level: "info",
        msg: "ingest_all_ok",
        files: results.map((row) => ({
          sourceFile: row.preview.sourceFile,
          documentId: row.documentId,
          version: row.preview.frontMatter.version,
          logicalDocumentId: row.preview.frontMatter.docId,
          isCurrentVersion: row.isCurrentVersion,
          sectionRowCount: row.sectionRowCount,
        })),
      },
      null,
      2,
    ),
  );

  await closePool();
}

main().catch(async (error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "ingest_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  await closePool();
  process.exitCode = 1;
});