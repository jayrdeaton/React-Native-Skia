// package.json points both "react-native" and "browser" at this file, which works because it has no .web twin itself: Metro doesn't
// platform-resolve an exports-map target, but it does resolve the relative imports below, so web bundles get loadSkiaWeb.web.ts and native
// ones the no-op. src/__tests__/imports.test.ts holds that, and that nothing here imports Skia but the .web file.
export { lazySkia } from './lazySkia'
export { loadSkiaWeb } from './loadSkiaWeb'
export { locateSkiaWebFile } from './locateSkiaWebFile'
