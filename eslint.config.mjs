import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "node_modules/**", "design/**", "next-env.d.ts", "coverage/**", "playwright-report/**", "test-results/**", ".local-db/**", "public/sw.js"] },
  ...nextVitals,
  ...nextTs,
  // Logos SVG locaux : next/image n'apporte rien ici.
  { rules: { "@next/next/no-img-element": "off" } },
  {
    files: ["src/scoring/**/*.ts", "src/releases/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["@/*", "../*", "next/*", "@prisma/*", "react"] }],
    },
  },
];

export default config;
