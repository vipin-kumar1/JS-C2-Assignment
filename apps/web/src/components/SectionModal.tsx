import { useEffect, type ReactNode } from "react";
import type { DocumentSectionResponse } from "@ska/shared-types";

type SectionModalProps = {
  open: boolean;
  loading: boolean;
  section: DocumentSectionResponse | null;
  onClose: () => void;
};

export function SectionModal({
  open,
  loading,
  section,
  onClose,
}: SectionModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  let body: ReactNode;
  if (loading) {
    body = (
      <div className="modal__loading" aria-live="polite">
        <span className="chat__spinner" aria-hidden="true" />
        Loading section…
      </div>
    );
  } else if (section) {
    body = (
      <>
        <p className="modal__section-ref">{section.sectionReference}</p>
        <pre className="modal__section-body">{section.content}</pre>
      </>
    );
  } else {
    body = null;
  }

  return (
    <div className="modal" role="presentation">
      <button
        type="button"
        className="modal__backdrop"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div
        className="modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="section-modal-title"
      >
        <header className="modal__header">
          <h2 id="section-modal-title" className="modal__title">
            {section?.documentTitle ?? "Source document"}
          </h2>
          <button
            type="button"
            className="modal__close"
            onClick={onClose}
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M18 6L6 18M6 6l12 12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>
        <div className="modal__content">{body}</div>
      </div>
    </div>
  );
}