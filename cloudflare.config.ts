import { defineConfig } from 'cf/config'

// A static site: "cf deploy dist" uploads the finished build. There is no server code.
export default defineConfig({
  worker: {
    name: 'portfolio-site',
    compatibilityDate: '2026-12-23',
    assets: { notFoundHandling: '404-page' },
  },
})
