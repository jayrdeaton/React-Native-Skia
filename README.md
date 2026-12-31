# @rific/skia

Load [React Native Skia](https://shopify.github.io/react-native-skia/) on the web before anything draws with it.

**[Overview](https://rific.jaydeaton.com/packages/skia)**: an info page in the Rific Starter showcase, since this is an optional package with no runnable demo there.

On the web, Skia draws through CanvasKit, a WASM file fetched at runtime. `@shopify/react-native-skia` builds its `Skia` object from CanvasKit when the module is first evaluated, so a component that imports Skia can't even be imported until CanvasKit has loaded. On native there is nothing to wait for.

This package is the small amount of code that takes: `lazySkia` turns a Skia component into one that waits, `loadSkiaWeb` loads CanvasKit once for the whole app, and `locateSkiaWebFile` finds the WASM file under an Expo base URL. It works in any Expo app bundled by Metro.

## Installation

```sh
npm install @rific/skia @shopify/react-native-skia
```

The web needs CanvasKit's WASM file in the app's `public` folder. Skia ships a command that copies it there from the version you have installed, so run it after every install:

```json
"scripts": {
  "postinstall": "setup-skia-web public"
}
```

Add `/public/canvaskit.wasm` to `.gitignore`.

### Peer dependencies

- `@shopify/react-native-skia` >=2.6.0
- `react` >=19.0.0

## The host pair

Give each Skia component a host: two small files, side by side, that Metro picks between by platform.

```tsx
// BoardHost.tsx: native renders the board directly, on the first frame
import { Board, type BoardProps } from './Board'

export default function BoardHost(props: BoardProps) {
  return <Board {...props} />
}
```

```tsx
// BoardHost.web.tsx: the web imports the board only once CanvasKit has loaded
import { lazySkia } from '@rific/skia'

import type { BoardProps } from './Board'

export default lazySkia<BoardProps>(() => import('./Board').then((m) => ({ default: m.Board })))
```

Everywhere else in the app, import the host and never `Board` itself.

- Call `lazySkia` at module scope, as above, so the component is created once. Called during a render, it would be a new component every time, remounting the board.
- Import only types from `./Board` in the web host. A plain import would evaluate Skia before CanvasKit is there.
- A test that imports a native host imports Skia, which throws under Jest (it has no native bindings there). Mock the host, or don't import the screen that uses it.

## API

| Export | Description |
|--------|-------------|
| `lazySkia<P>(load)` | A component that draws nothing until CanvasKit has loaded, then imports and draws the one `load` resolves to (`() => Promise<{ default: ComponentType<P> }>`), passing its props straight through. If CanvasKit or the import fails, the error goes to the nearest error boundary. |
| `loadSkiaWeb()` | `Promise<void>`: loads CanvasKit on the web, and resolves at once on native. Safe to call as often as you like. `lazySkia` calls it for you. |
| `locateSkiaWebFile(file)` | Where the WASM file is served from: `<baseUrl>/<file>`, or `/<file>` without a base URL. `loadSkiaWeb` uses it for you. |

### `loadSkiaWeb`

Call it yourself when you want more than a blank space while CanvasKit loads, or to start loading before the first Skia component is on screen:

```tsx
const LazyBoard = lazy(() => loadSkiaWeb().then(() => import('./Board').then((m) => ({ default: m.Board }))))

export default function BoardHost(props: BoardProps) {
  return (
    <Suspense fallback={<BoardPlaceholder />}>
      <LazyBoard {...props} />
    </Suspense>
  )
}
```

Skia keeps the result of its first load, a failed one included, for the rest of the page's life, so a load that failed isn't tried again until the page is reloaded.

### `locateSkiaWebFile`

An Expo web export serves `public/canvaskit.wasm` under the app's base URL (`experiments.baseUrl` in the app config): `/snake/canvaskit.wasm` when it's `/snake`, and `/canvaskit.wasm` when there is none. There's nothing to wire up, since Expo fills the base URL in when Metro bundles the app.

You only need it if you call Skia's own `LoadSkiaWeb` or render its `WithSkiaWeb`:

```tsx
<WithSkiaWeb opts={{ locateFile: locateSkiaWebFile }} getComponent={() => import('./Board')} />
```

Without it, CanvasKit looks for the file next to the running script or the page, which under a base URL is the wrong place.

## License

MIT
