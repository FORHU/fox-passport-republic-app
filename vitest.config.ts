import { configDefaults, defineConfig } from 'vitest/config'
import { realpathSync } from 'fs'
import { resolve } from 'path'

// On Windows a terminal can start in `c:\...`; the real path is `C:\...`.
// Without this, React is loaded once under each and every hook fails.
const root = realpathSync.native(process.cwd())
process.chdir(root)

export default defineConfig({
  root,
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    exclude: [...configDefaults.exclude, '**/e2e/**'],
  },
  resolve: {
    alias: {
      '@/shared': resolve(root, './src/shared'),
      '@/features': resolve(root, './src/features'),
      // Matches tsconfig's "@/app/*": ["./src/app/*"].
      '@/app': resolve(root, './src/app'),
      // Matches tsconfig's "@/*": ["./src/*"].
      '@': resolve(root, './src'),
    },
  },
})
