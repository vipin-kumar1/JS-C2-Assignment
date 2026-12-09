import { readdir } from "node:fs/promises";
import { getDefaultKnowledgeBaseDir } from "./knowledgeBasePath.js";
import {
  ingestKnowledgeMarkdownFile,
  type IngestPersistResult,
  readAndParseKnowledgeMarkdown,
} from "./ingestDocument.js";

export async function listKnowledgeBaseMarkdownFiles(
  knowledgeBaseDir: string,
): Promise<string[]> {
  const entries = await readdir(knowledgeBaseDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

function sortForVersionIngestion(
  knowledgeBaseDir: string,
  fileNames: string[],
): Promise<string[]> {
  return Promise.all(
    fileNames.map(async (fileName) => {
      const preview = await readAndParseKnowledgeMarkdown(knowledgeBaseDir, fileName);
      return {
        fileName,
        docId: preview.frontMatter.docId,
        version: preview.frontMatter.version,
      };
    }),
  ).then((items) =>
    items
      .sort((a, b) => {
        if (a.docId !== b.docId) {
          return a.docId.localeCompare(b.docId);
        }
        return a.version - b.version;
      })
      .map((item) => item.fileName),
  );
}

export async function ingestAllKnowledgeBaseMarkdown(
  repoRoot: string,
): Promise<IngestPersistResult[]> {
  const knowledgeBaseDir = getDefaultKnowledgeBaseDir(repoRoot);
  const files = await listKnowledgeBaseMarkdownFiles(knowledgeBaseDir);
  const ordered = await sortForVersionIngestion(knowledgeBaseDir, files);

  const results: IngestPersistResult[] = [];
  for (const fileName of ordered) {
    const result = await ingestKnowledgeMarkdownFile(knowledgeBaseDir, fileName);
    if ("documentId" in result) {
      results.push(result);
    }
  }
  return results;
}