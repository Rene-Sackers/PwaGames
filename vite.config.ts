import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative base so the same build works at a domain root and under
  // https://<user>.github.io/<repo>/.
  base: './',
  build: {
    // E-ink tablets often ship an old Chromium WebView.
    target: ['es2020', 'chrome87', 'safari14'],
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
