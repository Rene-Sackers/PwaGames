import { readFileSync } from 'node:fs'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  // Relative base so the same build works at a domain root and under
  // https://<user>.github.io/<repo>/.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    // E-ink tablets often ship an old Chromium WebView.
    target: ['es2020', 'chrome87', 'safari14'],
  },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: 'PwaGames',
        name: 'PwaGames',
        short_name: 'PwaGames',
        description: 'Small offline games for phones, tablets and e-ink.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        categories: ['games'],
        // Left out on purpose: Android paints the navigation bar of the installed app in this fixed colour,
        // whatever the theme. Without it the bar follows the device. The plugin would add its own default.
        theme_color: undefined,
        background_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,wasm,bin,json,webmanifest}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
