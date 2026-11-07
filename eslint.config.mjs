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
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
