/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SITE_URL?: string;
  readonly VITE_ADSENSE_CLIENT?: string;
  readonly VITE_ADSENSE_ENABLED?: string;
  readonly VITE_ADSENSE_SLOT_HOME?: string;
  readonly VITE_ADSENSE_SLOT_COLLECTION?: string;
  readonly VITE_ADSENSE_SLOT_PATH?: string;
  readonly VITE_ADSENSE_SLOT_DETAIL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
