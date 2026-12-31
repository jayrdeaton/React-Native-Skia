module.exports = require('@infinitetoken/jest-config/react-native')({
  overrides: {
    // An override, since the preset's own mapper takes tsconfig's paths first, and would send this to Skia's declarations. The real loader
    // fetches CanvasKit's WASM, which jsdom can't
    moduleNameMapper: {
      '^@shopify/react-native-skia/src/web$': '<rootDir>/src/__mocks__/rn-skia-web.ts'
    }
  }
})
