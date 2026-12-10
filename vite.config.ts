/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative paths, so the built game works from any folder — including
  // GitHub Pages, which serves it from /LegacyGame/ instead of the root.
  base: './',
  // Some tests simulate whole years of life. GitHub's machines are slower than
  // ours: give them room, or a slow (not broken) test blocks the deploy.
  test: { testTimeout: 30000 },
})
