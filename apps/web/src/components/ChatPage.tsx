import { type FormEvent, useEffect, useRef, useState } from "react";
import type { AskCitation, DocumentSectionResponse } from "@ska/shared-types";
import {
  ApiRequestError,
  fetchDocumentSection,
  getApiBaseUrl,
  submitAsk,
  usesDevApiProxy,
} from "../services/api";
import { SectionModal } from "./SectionModal";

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
  const scrollAnchorRef = useRef<HTMLDivElement>(null);

  const apiBaseUrl = getApiBaseUrl();
  const authMode = usesDevApiProxy()
    ? "Vite dev proxy (server-injected API key)"
    : import.meta.env.VITE_SKA_API_KEY
      ? "Bearer key from env (dev fallback)"
      : "No API key configured — requests will return 401";

  const sectionModalOpen =
    sectionLoadingId !== null || sectionPreview !== null;

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread, isLoading]);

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
      const section = await fetchDocumentSection(
        citation.sectionId,
        citation.ownerTeam,
      );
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
    <div className="chat-viewport" aria-labelledby="chat-heading">
      <header className="chat-topbar">
        <h1 id="chat-heading" className="chat-topbar__title">
          Secure Knowledge Assistant
        </h1>
        <p className="chat-topbar__meta" title={`${apiBaseUrl} · ${authMode}`}>
          Policy Q&amp;A · <code>{apiBaseUrl}</code>
        </p>
      </header>

      {(error || sectionError) && (
        <div className="chat-toasts" role="status">
          {error ? (
            <div className="chat-toast chat-toast--error" role="alert">
              {error}
            </div>
          ) : null}
          {sectionError ? (
            <div className="chat-toast chat-toast--error" role="alert">
              {sectionError}
            </div>
          ) : null}
        </div>
      )}

      <div className="chat-scroll">
        <div className="chat-thread">
          {thread.length === 0 && !isLoading ? (
            <div className="chat-welcome">
              <WelcomeIcon className="chat-welcome__icon" />
              <h2 className="chat-welcome__title">How can I help you today?</h2>
              <p className="chat-welcome__text">
                Ask about company policies. Answers include citations you can open
                for the full source section.
              </p>
              <ul className="chat-welcome__hints">
                <li>How many annual leave days are available?</li>
                <li>What is the daily meal allowance for international travel?</li>
                <li>How long must financial records be kept?</li>
              </ul>
            </div>
          ) : null}

          <ul className="chat-messages" aria-live="polite">
            {thread.map((message) => (
              <li
                key={message.id}
                className={`chat-row chat-row--${message.role}${
                  message.role === "assistant" && message.abstained
                    ? " chat-row--abstain"
                    : ""
                }`}
              >
                <div
                  className={`chat-avatar chat-avatar--${message.role}`}
                  aria-hidden="true"
                >
                  {message.role === "user" ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 2l2.4 7.4H22l-6 4.6 2.3 7-6.3-4.6L5.7 21l2.3-7-6-4.6h7.6L12 2z"
                        fill="currentColor"
                        opacity="0.9"
                      />
                    </svg>
                  )}
                </div>
                <div className="chat-row__body">
                  <span className="chat-row__label">
                    {message.role === "user" ? "You" : "Assistant"}
                  </span>
                  {message.role === "assistant" && message.abstained ? (
                    <p className="chat-abstain-badge">Abstained — no authorized answer</p>
                  ) : null}
                  <div className="chat-row__content">{message.content}</div>
                  {message.role === "assistant" && message.citations.length > 0 ? (
                    <ul className="chat-sources">
                      {message.citations.map((cite) => (
                        <li key={cite.sectionId}>
                          <button
                            type="button"
                            className="chat-source-chip"
                            disabled={sectionLoadingId === cite.sectionId}
                            onClick={() => handleCitationClick(cite)}
                            title={cite.supportingExcerpt}
                          >
                            <span className="chat-source-chip__icon" aria-hidden="true">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                <path
                                  d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                />
                                <path d="M14 2v6h6" stroke="currentColor" strokeWidth="2" />
                              </svg>
                            </span>
                            <span className="chat-source-chip__text">
                              <span className="chat-source-chip__title">
                                {cite.documentTitle}
                              </span>
                              <span className="chat-source-chip__ref">
                                {cite.sectionReference}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            ))}
            {isLoading ? (
              <li className="chat-row chat-row--assistant chat-row--loading">
                <div className="chat-avatar chat-avatar--assistant" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 2l2.4 7.4H22l-6 4.6 2.3 7-6.3-4.6L5.7 21l2.3-7-6-4.6h7.6L12 2z"
                      fill="currentColor"
                      opacity="0.9"
                    />
                  </svg>
                </div>
                <div className="chat-row__body">
                  <span className="chat-row__label">Assistant</span>
                  <p className="chat-typing" aria-live="polite">
                    <span className="chat-typing__dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                    Retrieving authorized knowledge…
                  </p>
                </div>
              </li>
            ) : null}
          </ul>
          <div ref={scrollAnchorRef} className="chat-scroll-anchor" />
        </div>
      </div>

      <div className="chat-composer">
        <form className="chat-composer__form" onSubmit={handleSubmit}>
          <div className="chat-composer__box">
            <label className="visually-hidden" htmlFor="question-input">
              Your question
            </label>
            <input
              id="question-input"
              className="chat-composer__input"
              type="text"
              name="question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Message Secure Knowledge Assistant…"
              autoComplete="off"
              disabled={isLoading}
            />
            <button
              className="chat-composer__send"
              type="submit"
              disabled={isLoading || question.trim().length === 0}
              aria-label={isLoading ? "Sending" : "Send message"}
            >
              {isLoading ? (
                <span className="chat__spinner chat__spinner--sm" aria-hidden="true" />
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 19V5M5 12l7-7 7 7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
          <p className="chat-composer__disclaimer">
            Answers are grounded in authorized policy documents with citations.
          </p>
        </form>
      </div>

      <SectionModal
        open={sectionModalOpen}
        loading={sectionLoadingId !== null}
        section={sectionPreview}
        onClose={closeSectionPreview}
      />
    </div>
  );
}

function WelcomeIcon({ className }: { className?: string }) {
  return (
    <div className={className}>
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
        <path
          d="M8 12h8M12 8v8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}