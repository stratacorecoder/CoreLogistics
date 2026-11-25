/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONSULTATION_ENDPOINT?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_BASE_PATH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
