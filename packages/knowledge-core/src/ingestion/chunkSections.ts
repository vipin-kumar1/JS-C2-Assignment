import type { ParsedMarkdownSection } from "./parseMarkdown.js";

const DEFAULT_MAX_CHARS = 1200;

export type SectionChunk = {
  sectionTitle: string;
  sectionPath: string;
  content: string;
  chunkIndex: number;
};

/**
 * Turns parsed heading sections into ordered chunks.
 * Splits very long sections by paragraph to stay within size limits.
 */
export function buildSectionChunks(
  sections: ParsedMarkdownSection[],
  maxChars: number = DEFAULT_MAX_CHARS,
): SectionChunk[] {
  const chunks: SectionChunk[] = [];
  let chunkIndex = 0;

  for (const section of sections) {
    const parts = splitByMaxChars(section.body, maxChars);
    for (const part of parts) {
      chunks.push({
        sectionTitle: section.sectionTitle,
        sectionPath: section.sectionPath,
        content: part,
        chunkIndex,
      });
      chunkIndex += 1;
    }
  }

  return chunks;
}

function splitByMaxChars(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) {
    return [text];
  }

  const paragraphs = text.split(/\n\n+/);
  const results: string[] = [];
  let buffer = "";

  for (const paragraph of paragraphs) {
    const candidate = buffer.length === 0 ? paragraph : `${buffer}\n\n${paragraph}`;
    if (candidate.length <= maxChars) {
      buffer = candidate;
      continue;
    }

    if (buffer.length > 0) {
      results.push(buffer);
      buffer = paragraph;
      continue;
    }

    results.push(paragraph.slice(0, maxChars));
    buffer = paragraph.slice(maxChars);
  }

  if (buffer.length > 0) {
    results.push(buffer);
  }

  return results;
}