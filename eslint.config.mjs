import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // M7: every guest-facing kiosk string comes from messages/ (brief). Symbols allowed.
  {
    files: ["app/kiosk/**/*.tsx", "components/kiosk/**/*.tsx", "components/ui/**/*.tsx", "app/layout.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        {
          noStrings: true,
          ignoreProps: true,
          allowedStrings: ["·", "★", "−", "+", "×", "→", "←", "%", ":", "/", "(", ")", "–", "✓", "•", "…", "#", "*", ",", "↓", "✕", "✦",
            // Brand and place names never translated (M7 spec §5.1).
            "MoMo", "’", "s", "MoMo’s", "KL"],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local tooling, not app code: installed agent skills and scratch space.
    ".agents/**",
    ".claude/**",
    ".superpowers/**",
  ]),
]);

export default eslintConfig;
