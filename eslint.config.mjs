import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Installed agent skills (not app code):
    ".agents/**",
    // Dev tooling scripts:
    "scripts/**",
    // Test artifacts:
    "test-results/**",
    "playwright-report/**",
    "blob-report/**",
    // Compiled PWA service worker:
    "public/sw.js",
    "public/sw.js.map",
  ]),
  {
    files: ["lib/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/components/*", "@/app/*", "../components/*", "../app/*", "../../components/*", "../../app/*"],
              message: "Domain layer (lib/domain/) must remain pure and cannot import from UI layers (components/ or app/).",
            },
            {
              group: ["@/data/mocks", "**/data/mocks"],
              message: "Domain layer cannot import mock seed data.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "app/**/*.ts",
      "app/**/*.tsx",
      "components/**/*.ts",
      "components/**/*.tsx",
      "lib/sync/**/*.ts",
      "lib/data/supabase/**/*.ts",
      "lib/data/supabase-offline-provider.ts",
      "lib/data/mock/state.ts",
      "lib/data/mock/config.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/data/mocks", "**/data/mocks"],
              message: "Production modules cannot import @/data/mocks directly (keep mock datasets isolated to mock-provider/offline-provider).",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
