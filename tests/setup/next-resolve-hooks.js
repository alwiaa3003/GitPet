// Node's ESM resolver needs file extensions for packages without an
// "exports" map. Next.js bundles resolve `next/server` fine, so tests map
// bare `next/*` subpaths to their `.js` files instead of changing app code.
export async function resolve(specifier, context, nextResolve) {
  if (/^next\/[a-z-]+$/.test(specifier)) {
    return nextResolve(`${specifier}.js`, context);
  }
  return nextResolve(specifier, context);
}
