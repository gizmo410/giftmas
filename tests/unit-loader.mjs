import { registerHooks } from "node:module";
import { extname } from "node:path";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const isLocal = specifier.startsWith(".") || specifier.startsWith("/");
    if (!isLocal || extname(specifier)) return nextResolve(specifier, context);
    return nextResolve(`${specifier}.js`, context);
  },
});
