declare module "*.css";

interface ImportMetaEnv {
  /** Where the api worker runs in development, e.g. http://localhost:8787. Empty: same host. */
  readonly VITE_API_ORIGIN?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
