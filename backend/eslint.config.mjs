import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["uploads/**", ".mail/**", "dist/**", "coverage/**"] },
  {
    files: ["**/*.js"],
    ...js.configs.recommended,
    languageOptions: { sourceType: "commonjs", globals: globals.node },
    rules: { ...js.configs.recommended.rules, "no-unused-vars": ["error", { args: "none" }] }
  }
];
