/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly PROD: boolean;
  readonly DEV: boolean;
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  /** 'preview' = mode demo/pratinjau lokal eksplisit; 'firebase' = wajib konfigurasi Firebase. */
  readonly VITE_AUTH_MODE?: string;
  /** '1' = pakai Firebase Auth Emulator di 127.0.0.1:9099 (localhost saja, development saja). */
  readonly VITE_AUTH_EMULATOR?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
