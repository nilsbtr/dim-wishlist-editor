import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite-plus'

const generated = ['src/routeTree.gen.ts', 'public/data/**', 'docs/research/**']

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
          nitro(),
        ],
  test: {
    include: ['src/**/*.test.ts', 'pipeline/**/*.test.ts'],
  },
  fmt: {
    printWidth: 100,
    semi: false,
    singleQuote: true,
    ignorePatterns: [...generated, 'pnpm-lock.yaml'],
  },
  lint: {
    plugins: ['typescript', 'react', 'jsx-a11y', 'import', 'unicorn', 'vitest'],
    categories: { correctness: 'error', suspicious: 'error' },
    rules: {
      'react/react-in-jsx-scope': 'off',
      'react/rules-of-hooks': 'error',
      'import/no-unassigned-import': ['error', { allow: ['**/*.css'] }],
    },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: generated,
  },
}))
