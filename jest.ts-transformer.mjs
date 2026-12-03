import { stripTypeScriptTypes } from "node:module";

export default {
  process(sourceText, sourcePath) {
    if (sourcePath.endsWith(".ts") || sourcePath.endsWith(".tsx")) {
      return {
        code: stripTypeScriptTypes(sourceText, { mode: "transform" }),
      };
    }
    return { code: sourceText };
  },
};
