/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** When true, browser calls same-origin `/api/*`; Vite injects DEV_BROWSER_API_KEY server-side. */
  readonly VITE_USE_DEV_API_PROXY?: string;
  /**
   * Direct-to-API dev only — bundled into the client. Prefer dev proxy + DEV_BROWSER_API_KEY.
   */
  readonly VITE_SKA_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}