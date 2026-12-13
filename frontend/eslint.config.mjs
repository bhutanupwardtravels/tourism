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
  ]),
  {
    // Plain .js files here are Node CommonJS scripts (package.json has no
    // "type": "module"), so require() is the correct import form for them.
    files: ["**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // zod must come through src/lib/zod.ts, which turns off its eval probe
    // (a Content-Security-Policy violation in the browser).
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/zod.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: [{ name: "zod", message: "Import from \"@/lib/zod\" instead (it disables zod's eval probe, which breaks the CSP)." }],
      }],
    },
  },
]);

export default eslintConfig;
