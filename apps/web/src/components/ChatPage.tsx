import { type FormEvent, useState } from "react";
import type { AskCitation, DocumentSectionResponse } from "@ska/shared-types";
import {
  ApiRequestError,
  fetchDocumentSection,
  getApiBaseUrl,
  submitAsk,
  usesDevApiProxy,
} from "../services/api";

type ThreadItem =
  | { id: string; role: "user"; content: string }
  | {
      id: string;
      role: "assistant";
      content: string;
      citations: AskCitation[];
      abstained: boolean;
    };

export function ChatPage() {
  const [question, setQuestion] = useState("");
  const [thread, setThread] = useState<ThreadItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sectionPreview, setSectionPreview] = useState<DocumentSectionResponse | null>(
    null,
  );
  const [sectionLoadingId, setSectionLoadingId] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);

  const apiBaseUrl = getApiBaseUrl();
  const authMode = usesDevApiProxy()
    ? "Vite dev proxy (server-injected API key)"
    : import.meta.env.VITE_SKA_API_KEY
      ? "Bearer key from env (dev fallback)"
      : "No API key configured — requests will return 401";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isLoading) {
      return;
    }

    const userItem: ThreadItem = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
    };
    setThread((prev) => [...prev, userItem]);
    setQuestion("");
    setError(null);
    setIsLoading(true);

    try {
      const response = await submitAsk(trimmed);
      setThread((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response.answer,
          citations: response.citations,
          abstained: response.abstained,
        },
      ]);
    } catch (err) {
      if (err instanceof ApiRequestError && err.statusCode === 404) {
        setThread((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: err.message,
            citations: [],
            abstained: true,
          },
        ]);
      } else {
        const message =
          err instanceof ApiRequestError
            ? err.requestId
              ? `${err.message} (request ${err.requestId})`
              : err.message
            : err instanceof Error
              ? err.message
              : "Something went wrong. Is the API running?";
        setError(message);
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCitationClick(citation: AskCitation) {
    setSectionError(null);
    setSectionLoadingId(citation.sectionId);

    try {
      const section = await fetchDocumentSection(citation.sectionId);
      setSectionPreview(section);
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not load this section.";
      setSectionError(message);
      setSectionPreview(null);
    } finally {
      setSectionLoadingId(null);
    }
  }

  function closeSectionPreview() {
    setSectionPreview(null);
    setSectionError(null);
  }

  return (
    <section className="chat" aria-labelledby="chat-heading">
      <div className="chat__meta">
        <h2 id="chat-heading" className="chat__heading">
          Chat
        </h2>
        <p className="chat__hint">
          API target: <code>{apiBaseUrl}</code> — auth: {authMode}
        </p>
      </div>

      {error ? (
        <div className="chat__error" role="alert">
          {error}
        </div>
      ) : null}

      {sectionError ? (
        <div className="chat__error" role="alert">
          {sectionError}
        </div>
      ) : null}

      {sectionPreview ? (
        <article className="chat__section-preview" aria-labelledby="section-preview-title">
          <div className="chat__section-preview-header">
            <h3 id="section-preview-title" className="chat__section-preview-title">
              {sectionPreview.documentTitle}
            </h3>
            <button
              type="button"
              className="chat__section-close"
              onClick={closeSectionPreview}
            >
              Close
            </button>
          </div>
          <p className="chat__section-ref">{sectionPreview.sectionReference}</p>
          <pre className="chat__section-body">{sectionPreview.content}</pre>
        </article>
      ) : null}

      <ul className="chat__messages" aria-live="polite">
        {thread.length === 0 && !isLoading ? (
          <li className="chat__empty">
            Ask a question about company policies. The API decides what you may see;
            unsupported questions appear as abstentions in the thread.
          </li>
        ) : null}
        {thread.map((message) => (
          <li
            key={message.id}
            className={`chat__message chat__message--${message.role}${
              message.role === "assistant" && message.abstained
                ? " chat__message--abstain"
                : ""
            }`}
          >
            <span className="chat__message-label">
              {message.role === "user" ? "You" : "Assistant"}
            </span>
            {message.role === "assistant" && message.abstained ? (
              <p className="chat__abstain-badge">Abstained — no authorized answer</p>
            ) : null}
            <p>{message.content}</p>
            {message.role === "assistant" && message.citations.length > 0 ? (
              <ul className="chat__citations">
                {message.citations.map((cite) => (
                  <li key={cite.sectionId} className="chat__citation">
                    <button
                      type="button"
                      className="chat__citation-button"
                      disabled={sectionLoadingId === cite.sectionId}
                      onClick={() => handleCitationClick(cite)}
                    >
                      <strong>{cite.documentTitle}</strong>
                      <span className="chat__citation-ref">{cite.sectionReference}</span>
                      <span className="chat__citation-meta">
                        Click to load full section from the API
                      </span>
                      <span className="chat__citation-excerpt">{cite.supportingExcerpt}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
        {isLoading ? (
          <li className="chat__message chat__message--assistant chat__message--loading">
            <span className="chat__message-label">Assistant</span>
            <p className="chat__loading" aria-live="polite">
              <span className="chat__spinner" aria-hidden="true" />
              Retrieving authorized knowledge…
            </p>
          </li>
        ) : null}
      </ul>

      <form className="chat__form" onSubmit={handleSubmit}>
        <label className="chat__label" htmlFor="question-input">
          Your question
        </label>
        <div className="chat__input-row">
          <input
            id="question-input"
            className="chat__input"
            type="text"
            name="question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="How many annual leave days are available?"
            autoComplete="off"
            disabled={isLoading}
          />
          <button
            className="chat__submit"
            type="submit"
            disabled={isLoading || question.trim().length === 0}
          >
            {isLoading ? "Sending…" : "Submit"}
          </button>
        </div>
      </form>
    </section>
  );
}