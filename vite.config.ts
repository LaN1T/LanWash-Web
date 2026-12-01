import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const apiProxy = process.env.LANWASH_API_PROXY || 'https://lanwash.ru'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'logo-white.png', 'icons/apple-touch-icon.png', 'fonts/manrope.woff2'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,woff2,svg,webmanifest}'],
        // Распознавание QR для браузеров без BarcodeDetector нужно только кассе и только с сетью (код проверяет сервер):
        // остальным пользователям его заранее не скачиваем.
        globIgnores: ['**/jsQR-*.js', '**/branding/**'],
        // Переходы на адреса сервера (фото чека в новой вкладке, страницы оплаты) Service Worker не подменяет
        // страницей приложения. Ответы API он не кэширует вовсе: в них личные данные.
        navigateFallbackDenylist: [/^\/v1\//, /^\/pay\//, /^\/branding\//],
      },
      manifest: {
        id: '/',
        name: 'LanWash',
        short_name: 'LanWash',
        description: 'Мойки рядом, запись, бонусы и история визитов.',
        theme_color: '#2364e4',
        background_color: '#f5f6f8',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    // В dev /v1 и /pay идут на сервер LanWash. LANWASH_API_PROXY — другой сервер, например тестовый стенд.
    proxy: {
      // Со слешем: иначе '/pay' перехватил бы и страницу приложения /payments/<id>.
      '/v1/': { target: apiProxy, changeOrigin: true },
      '/pay/': { target: apiProxy, changeOrigin: true },
    },
  },
})
