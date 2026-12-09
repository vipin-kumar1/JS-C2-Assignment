export function jsonToolText(payload: unknown): {
  content: [{ type: "text"; text: string }];
  structuredContent?: Record<string, unknown>;
} {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(payload, null, 2),
      },
    ],
    structuredContent:
      typeof payload === "object" && payload !== null
        ? (payload as Record<string, unknown>)
        : { value: payload },
  };
}

export function toolError(message: string): {
  content: [{ type: "text"; text: string }];
  isError: true;
} {
  return {
    content: [
      {
        type: "text",
        text: message,
      },
    ],
    isError: true,
  };
}