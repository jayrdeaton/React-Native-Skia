# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# @rific/skia

What the apps share for React Native Skia. So far that's its web loader: a lazy host for each Skia component, one CanvasKit loader, and its WASM file found under an Expo base URL.

Part of the `@rific` package ecosystem. The README is the API.

## Commands

```bash
npm run build        # tsup, outputs CJS + ESM + types to dist/
npm run lint         # ESLint
npm run fix          # ESLint --fix
npm test             # Jest (18 tests)
npm run typecheck    # TypeScript type check (tsc --noEmit)
npm run verify       # lint + test + typecheck + build, in that order
```

Always run `npm run lint` before finishing any task. Try a change in an app through yalc, always (Jay): `yalc publish` here, `yalc add @rific/skia` and `npm install` in the app, then `npm run build && yalc push` here after each change. Never a packed tarball or `npm link`.

## Release

Jay publishes the first version by hand with `jrd npm init`, which also has npm trust this repo's `publish.yml`. After that it's tag-based, with npm trusted publishing (OIDC, no token): `npm run release:patch` (or `:minor`, `:major`) bumps the version and pushes the tag, and `publish.yml` publishes it.

## Architecture

```
src/
  index.ts                 - the public exports
  lazySkia.tsx             - a React.lazy over loadSkiaWeb().then(load), in a Suspense with a null fallback
  loadSkiaWeb.ts           - native: resolves at once
  loadSkiaWeb.web.ts       - the web: Skia's LoadSkiaWeb with locateSkiaWebFile
  locateSkiaWebFile.ts     - `<EXPO_BASE_URL>/<file>`
  __mocks__/rn-skia-web.ts - Skia's /src/web, mapped in jest.config.cjs
  __tests__/               - lazySkia, loadSkiaWeb, locateSkiaWebFile, and imports (the boundary below)
```

## Where it came from (2026-12-30)

`@tastic/hud/skia`, a package for games. The audit of the `@rific` and `@tastic` packages that day found apps that aren't games taking hud for it, or keeping a copy of their own (Swirlio, Distant Cousins), so it moved here (Jay: yes). hud's own copy went in the same round, and its `TriggerGaugeHost` loads Skia through this package.

It was `@rific/skia-web` until the day it was first published (Jay: "I just don't love that web is baked in to the name. Could skia not be a housing for other things?"). So other Skia pieces that more than one app needs can come here too.

**A piece that draws with Skia gets an entry of its own** (`@rific/skia/<name>`), never an export of the main one. The apps' web hosts import `lazySkia` from the main entry before CanvasKit has loaded, and anything it exported that imports Skia would be evaluated with it, too early.

## What must not change

- **Nothing here imports Skia but `loadSkiaWeb.web.ts`.** Skia's own module binds to `global.CanvasKit` once, as it's evaluated (`export const Skia = JsiSkApi(global.CanvasKit)`), so whatever imports it first must come after the load. Only a dynamic import defers that.
- **`loadSkiaWeb.ts` never names Skia's `/src/web`,** not even behind a `Platform.OS` check. It pulls in canvaskit-wasm, whose `require('fs')` Metro can't resolve for iOS or Android, and Metro resolves every import whether it runs or not. The file extension is what keeps it out. `imports.test.ts` holds both of these.
- **`index.ts` has no `.web` twin.** Metro doesn't platform-resolve an exports-map target, so `react-native` and `browser` both point at it, and the split happens one relative import down. Pointing `browser` at a file whose twin holds the web code bundles fine and then fails in the browser (`ReferenceError: CanvasKit is not defined`): hud shipped that briefly in 2026-10. Searching a bundle for `canvaskit` proves nothing. The only real check is a web export clicked through in a browser.
- **`dist` holds the native half.** tsup resolves `./loadSkiaWeb` to the plain file. Only Node reads `dist` (Expo's server render, Jest), where nothing draws.

## Why the host pair (Jay, 2026-10-17)

The apps loaded Skia four ways on the web. The pair won over `SkiaGate`, a component that took a `getComponent`: native draws on the first frame, where `SkiaGate` mounted through a dynamic import there too, for nothing; the lazy component sits at module scope by construction; and every app goes through one loader. The native half can't come from a package, since it needs a static import of the app's own component.

## The WASM file

- **`process.env.EXPO_BASE_URL` is inlined in node_modules too:** babel-preset-expo adds it to its `define-plugin`, which runs on every file, and `@expo/metro-config` fills it from `experiments.baseUrl` with the trailing slashes stripped ('' when unset). It isn't inlined when the bundler runs with `NODE_ENV=test`, which is why the function reads it when called and the tests set the variable.
- **Skia keeps its first load's promise,** a failed one included, for the life of the page, so whichever call loads CanvasKit first has to pass `locateFile`. It's kept per module instance: an app that imports Skia's `lib/module/web` as well has two, which share only `global.CanvasKit`.
- Without a `locateFile`, canvaskit-wasm 0.41 looks next to the running script, or next to the page when none is running: `/canvaskit.wasm` from `/snake`, or under `/_expo/static/js/web/`.

## Types

The tsconfig maps Skia's `/src/web` to the declarations Skia ships for it. Without that the type check reads Skia's source, which needs react-native and reanimated installed here. An app's own type check does read that source, and has both.

## Code style

ESLint and Prettier from `@infinitetoken/eslint-config/react-native`: single quotes, no semicolons, no trailing commas, width 1000. No em dashes or en dashes anywhere.
