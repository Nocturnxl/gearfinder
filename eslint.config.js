import ts from "typescript-eslint";
export default [
  ...ts.configs.recommended,
  {
    rules: { "no-empty": "error", "no-eval": "error", "no-debugger": "error" },
  },
];
