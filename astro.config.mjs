import { defineConfig, fontProviders } from 'astro/config'

export default defineConfig({
  // The launch switch: see src/lib/launch.mjs.
  site: process.env.SITE_URL || undefined,
  // HTML-aware compression, so the spaces between inline elements survive.
  compressHTML: true,
  devToolbar: { enabled: false },
  fonts: [{
    provider: fontProviders.local(),
    name: 'Overpass',
    cssVariable: '--font-overpass',
    fallbacks: ['sans-serif'],
    options: {
      variants: [{ weight: '300 800', style: 'normal', src: ['./src/assets/fonts/Overpass.woff2'] }],
    },
  }],
})
