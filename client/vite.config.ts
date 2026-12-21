import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { qrcode } from 'vite-plugin-qrcode'
import path from 'path'

const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Matches the tile host with or without an a./b./c. subdomain. */
const tileCachePattern = (tileUrl: string | undefined): RegExp => {
  const template = tileUrl?.trim().startsWith('https://') ? tileUrl.trim() : DEFAULT_TILE_URL
  const host = new URL(template.replace(/\{[^}]+\}/g, 'x')).hostname.replace(/^x\./, '')
  return new RegExp(`^https://([a-z0-9-]+\\.)?${escapeRegExp(host)}/`, 'i')
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: true,
  },
  plugins: [
    qrcode(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'AnantYatra — Infinite Journeys',
        short_name: 'AnantYatra',
        description: 'Unlimited multi-stop road trip route planner',
        theme_color: '#042A2B',
        background_color: '#0f172a',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: tileCachePattern(loadEnv(mode, process.cwd(), 'VITE_').VITE_TILE_URL),
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && (url.pathname === '/api/routes' || url.pathname.startsWith('/api/routes/share/')),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-saved-trips',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler|zustand)[\\/]/,
            },
            {
              name: 'map-vendor',
              test: /node_modules[\\/](leaflet|react-leaflet)[\\/]/,
            },
            {
              name: 'dnd-vendor',
              test: /node_modules[\\/]@dnd-kit[\\/]/,
            },
          ],
        },
      },
    },
  },
}))

