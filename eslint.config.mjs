import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { settings: { next: { rootDir: "apps/web" } } },
  { files: ["apps/mobile/**/*.tsx"], rules: { "jsx-a11y/alt-text": "off" } },
  globalIgnores(["**/.next/**", "**/node_modules/**", "apps/mobile/android/**", "apps/mobile/.expo/**", "apps/mobile/dist/**"]),
]);
