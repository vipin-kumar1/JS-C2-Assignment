import type { ReactNode } from "react";

type AppLayoutProps = {
  children: ReactNode;
};

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <h1>Secure Knowledge Assistant</h1>
          <p className="app-header__tagline">
            Ask questions about your organization&apos;s knowledge (skeleton UI)
          </p>
        </div>
      </header>
      <main className="app-main">{children}</main>
    </div>
  );
}