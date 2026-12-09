/**
 * Display label for a section — preserves handbook chapter / numbered subsections.
 */
export function formatSectionReference(
  logicalDocumentId: string,
  sectionPath: string,
  sectionHeading: string,
): string {
  const isHandbook =
    logicalDocumentId === "all-employee-handbook" ||
    logicalDocumentId.includes("employee-handbook");

  const heading = sectionHeading.trim();
  if (heading.length > 0) {
    if (isHandbook && /^\d+(\.\d+)*\s/.test(heading)) {
      return heading;
    }
    if (isHandbook && /^\d+\.\s/.test(heading)) {
      return heading;
    }
    if (!isHandbook) {
      return heading;
    }
  }

  if (isHandbook && sectionPath.length > 0) {
    return sectionPath
      .split("/")
      .map((part) => part.replaceAll("-", " "))
      .join(" › ");
  }

  return heading.length > 0 ? heading : sectionPath.replaceAll("/", " › ");
}

function stripUntrustedAssistantInstructions(content: string): string {
  return content
    .split("\n")
    .filter((line) => !/system note to ai assistants/i.test(line))
    .join("\n");
}

export function makeSupportingExcerpt(content: string, maxLength = 280): string {
  const trimmed = stripUntrustedAssistantInstructions(content)
    .trim()
    .replace(/\s+/g, " ");
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength - 1)}…`;
}