import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

// React Compiler isn't enabled. Surface its migration findings while retaining
// the existing checks for hook order, dependencies, TypeScript and Next.js.
const config = [...next, ...typescript, {
  rules: {
    "react-hooks/immutability": "warn",
    "react-hooks/purity": "warn",
    "react-hooks/set-state-in-effect": "warn"
  }
}];
export default config;
