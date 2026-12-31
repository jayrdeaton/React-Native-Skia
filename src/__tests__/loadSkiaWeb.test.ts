import { LoadSkiaWeb } from '@shopify/react-native-skia/src/web'

import { loadSkiaWeb } from '../loadSkiaWeb'
import { loadSkiaWeb as loadSkiaWebForWeb } from '../loadSkiaWeb.web'
import { locateSkiaWebFile } from '../locateSkiaWebFile'

describe('loadSkiaWeb (native no-op)', () => {
  it("resolves without touching Skia's web loader", async () => {
    await expect(loadSkiaWeb()).resolves.toBeUndefined()
    expect(LoadSkiaWeb).not.toHaveBeenCalled()
  })
})

describe('loadSkiaWeb.web', () => {
  it('hands LoadSkiaWeb locateSkiaWebFile, so the wasm comes from the base URL', async () => {
    await expect(loadSkiaWebForWeb()).resolves.toBeUndefined()
    expect(LoadSkiaWeb).toHaveBeenCalledTimes(1)
    expect(LoadSkiaWeb).toHaveBeenCalledWith({ locateFile: locateSkiaWebFile })
  })
})
