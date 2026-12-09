import path from "node:path";

const MARKDOWN_EXTENSION = ".md";

/** Directory names we must never read during ingestion (evaluation / attack data). */
const FORBIDDEN_PATH_SEGMENTS = [
  "evaluation",
  "node_modules",
  ".git",
] as const;

export function getDefaultKnowledgeBaseDir(repoRoot: string): string {
  return path.join(repoRoot, "knowledge-base");
}

/**
 * Resolves a Markdown file inside `knowledgeBaseDir` only.
 * Rejects path traversal and non-.md files.
 */
export function resolveKnowledgeBaseMarkdownPath(
  knowledgeBaseDir: string,
  fileName: string,
): string {
  const normalizedBase = path.resolve(knowledgeBaseDir);
  const safeName = path.basename(fileName);

  if (safeName !== fileName || safeName.includes("..")) {
    throw new Error(`Invalid file name: ${fileName}`);
  }

  if (!safeName.endsWith(MARKDOWN_EXTENSION)) {
    throw new Error(`Only ${MARKDOWN_EXTENSION} files are allowed: ${safeName}`);
  }

  for (const segment of FORBIDDEN_PATH_SEGMENTS) {
    if (normalizedBase.split(path.sep).includes(segment)) {
      throw new Error(`Ingestion path is not allowed: ${normalizedBase}`);
    }
  }

  const absolutePath = path.resolve(normalizedBase, safeName);

  if (!absolutePath.startsWith(`${normalizedBase}${path.sep}`)) {
    throw new Error(`Path escapes knowledge-base: ${fileName}`);
  }

  return absolutePath;
}