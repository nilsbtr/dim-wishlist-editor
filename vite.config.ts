import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig, loadEnv } from 'vite-plus'

// Generated files and copies of other people's code stay as they are.
const generated = [
  'src/routeTree.gen.ts',
  'data/**',
  'docs/research/**',
  'src/domain/dim/vendor/{types,wishlist-file,wishlists}.ts',
]

const securityHeaders = (syncUrl = '') => ({
  'Content-Security-Policy': [
    "default-src 'self'",
    // The theme and the first data of a page are inline scripts.
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://www.bungie.net",
    // Wishlists can be imported from any link. A web socket needs its address on its own.
    `connect-src 'self' https: ${syncUrl} ${syncUrl.replace(/^http/, 'ws')}`.trim(),
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
})

export default defineConfig(({ mode }) => ({
  server: { port: 3100 },
  preview: { port: 3100 },
  plugins:
    // Unit tests cover plain TypeScript and need none of the app plugins.
    mode === 'test'
      ? []
      : [
          tailwindcss(),
          tanstackStart({
            // Only the landing page is static. The editor reads the browser's own storage.
            prerender: { enabled: true, crawlLinks: false, autoStaticPathsDiscovery: false },
            pages: [{ path: '/' }],
          }),
          react({ compiler: true }),
          nitro({
            routeRules: {
              '/**': { headers: securityHeaders(loadEnv(mode, import.meta.dirname).VITE_SYNC_URL) },
            },
          }),
        ],
  test: {
    include: ['src/**/*.test.ts', 'pipeline/**/*.test.ts', 'sync/**/*.test.ts'],
  },
  fmt: {
    printWidth: 100,
    semi: false,
    singleQuote: true,
    ignorePatterns: [...generated, 'pipeline/evidence/**', 'pnpm-lock.yaml'],
  },
  lint: {
    plugins: ['typescript', 'react', 'jsx-a11y', 'import', 'unicorn', 'vitest'],
    categories: { correctness: 'error', suspicious: 'error' },
    rules: {
      'react/react-in-jsx-scope': 'off',
      'react/rules-of-hooks': 'error',
      'unicorn/consistent-function-scoping': 'off',
      // Files and network answers are typed where they are read.
      'typescript/no-unsafe-type-assertion': 'off',
      // Our groups are buttons that belong together, not form fields.
      'jsx-a11y/prefer-tag-over-role': 'off',
      // The second argument of expect() is the message shown on failure.
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
      'import/no-unassigned-import': ['error', { allow: ['**/*.css'] }],
    },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: generated,
  },
}))
