import security from "eslint-plugin-security";
import ts from "eslint-config-next/typescript";
export default [
  ...ts,
  security.configs.recommended,
  { ignores: [".next/**", "node_modules/**"] },
];
