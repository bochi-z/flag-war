import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

// Resolve bundler-style extensionless relative TypeScript imports (e.g. './types' -> './types.ts')
const loaderCode = `
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (specifier.startsWith('.') && !specifier.endsWith('.ts') && !specifier.endsWith('.js') && !specifier.endsWith('.mjs')) {
      return await nextResolve(specifier + '.ts', context);
    }
    throw err;
  }
}
`;

register(`data:text/javascript,${encodeURIComponent(loaderCode)}`, pathToFileURL('./'));

// Provide minimal browser globals for headless Node unit tests
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    setInterval: () => 1,
    clearInterval: () => {},
  };
}
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}
