import { defineConfig } from 'cf/config'

// A static site: "cf deploy dist" uploads the finished build. There is no server code.
// The custom domain is attached in Cloudflare, not here: the deploy key can only change this Worker, not the domain's DNS.
export default defineConfig({
  worker: {
    name: 'portfolio-site',
    compatibilityDate: '2026-12-23',
    assets: { notFoundHandling: '404-page' },
  },
})
