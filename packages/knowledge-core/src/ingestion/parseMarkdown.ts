export type ParsedFrontMatter = {
  title: string;
  docId: string;
  team: string;
  date: string;
  version: number;
  current: boolean;
};

export type ParsedMarkdownSection = {
  sectionTitle: string;
  sectionPath: string;
  headingLevel: 2 | 3;
  body: string;
};

export type ParsedMarkdownDocument = {
  frontMatter: ParsedFrontMatter;
  sections: ParsedMarkdownSection[];
  rawBody: string;
};

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function parseBoolean(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "yes" || normalized === "1") {
    return true;
  }
  if (normalized === "false" || normalized === "no" || normalized === "0") {
    return false;
  }
  throw new Error(`Invalid boolean value: ${value}`);
}

function parseFrontMatterBlock(block: string): ParsedFrontMatter {
  const fields: Record<string, string> = {};
  for (const line of block.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const colonIndex = trimmed.indexOf(":");
    if (colonIndex === -1) {
      continue;
    }
    const key = trimmed.slice(0, colonIndex).trim();
    const value = trimmed.slice(colonIndex + 1).trim();
    fields[key] = value;
  }

  const title = fields.title;
  const docId = fields.doc_id;
  const team = fields.team;
  const date = fields.date;
  const versionRaw = fields.version;
  const currentRaw = fields.current;
  const statusRaw = fields.status;

  if (!title || !docId || !team || !date || !versionRaw) {
    throw new Error(
      "Front matter must include title, doc_id, team, date, and version",
    );
  }

  const versionNumber = Number.parseFloat(versionRaw);
  if (Number.isNaN(versionNumber) || versionNumber < 1) {
    throw new Error(`Invalid version: ${versionRaw}`);
  }
  const version = Math.trunc(versionNumber);

  let current: boolean;
  if (currentRaw !== undefined) {
    current = parseBoolean(currentRaw);
  } else if (statusRaw !== undefined) {
    const status = statusRaw.trim().toLowerCase();
    if (status === "current") {
      current = true;
    } else if (
      status === "historical" ||
      status === "archived" ||
      status.startsWith("superseded")
    ) {
      current = false;
    } else {
      throw new Error(`Invalid status: ${statusRaw}`);
    }
  } else {
    throw new Error('Front matter must include "current" or "status"');
  }

  return {
    title,
    docId,
    team,
    date,
    version,
    current,
  };
}

type HeadingMatch = {
  level: 2 | 3;
  title: string;
  lineIndex: number;
};

function findHeadings(lines: string[]): HeadingMatch[] {
  const headings: HeadingMatch[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (line.startsWith("## ") && !line.startsWith("### ")) {
      headings.push({ level: 2, title: line.slice(3).trim(), lineIndex: index });
      continue;
    }
    if (line.startsWith("### ")) {
      headings.push({ level: 3, title: line.slice(4).trim(), lineIndex: index });
    }
  }

  return headings;
}

/**
 * Splits Markdown body into section-aware chunks at `##` and `###` headings.
 */
export function parseMarkdownDocument(markdown: string): ParsedMarkdownDocument {
  const frontMatterMatch = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!frontMatterMatch) {
    throw new Error("Markdown file must start with YAML front matter (---)");
  }

  const frontMatter = parseFrontMatterBlock(frontMatterMatch[1] ?? "");
  const rawBody = markdown.slice(frontMatterMatch[0].length);
  const lines = rawBody.split(/\r?\n/);

  const headings = findHeadings(lines);
  const sections: ParsedMarkdownSection[] = [];

  let level2Slug: string | undefined;

  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    const nextHeading = headings[index + 1];
    const startLine = heading.lineIndex + 1;
    const endLine = nextHeading ? nextHeading.lineIndex : lines.length;
    const bodyLines = lines.slice(startLine, endLine);
    const body = bodyLines.join("\n").trim();

    let sectionPath: string;
    if (heading.level === 2) {
      level2Slug = slugifyHeading(heading.title);
      sectionPath = level2Slug;
    } else if (level2Slug) {
      sectionPath = `${level2Slug}/${slugifyHeading(heading.title)}`;
    } else {
      sectionPath = slugifyHeading(heading.title);
    }

    sections.push({
      sectionTitle: heading.title,
      sectionPath,
      headingLevel: heading.level,
      body: body.length > 0 ? body : heading.title,
    });
  }

  return { frontMatter, sections, rawBody };
}