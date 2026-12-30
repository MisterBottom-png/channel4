import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The published 3.4 bundle constructs the decoder lazily. Inline this one
// JSON value at its call site to reproduce the same worker and page bytes.
// Plain TypeScript and Node tests can still use the standard JSON import.
const hitModule = fileURLToPath(new URL('./src/music/hits.ts', import.meta.url))
const frozen = JSON.stringify(JSON.parse(readFileSync(new URL('./engine/detector.json', import.meta.url), 'utf8')))
function inlineDetector() {
  return {
    name: 'sundrift-local-detector',
    enforce: 'pre',
    transform(code, id) {
      if (id !== hitModule) return
      const binding = "import detector from '../../engine/detector.json' with {type:'json'}"
      if (!code.includes(binding) || !code.includes('attach(detector)')) {
        throw new Error('Review the frozen decoder binding before packaging')
      }
      return code.replace(binding, '').replace('attach(detector)', () => 'attach(' + frozen + ')')
    }
  }
}

export default defineConfig({
  base: './',
  plugins: [inlineDetector()],
  worker: {plugins: () => [inlineDetector()]},
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 850,
  },
})
