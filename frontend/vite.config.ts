import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';

const isAdminBuild = process.env.VITE_APP_MODE === 'admin';

const adminPwaPlugin = (): Plugin => ({
  name: 'miracle-admin-pwa',
  transformIndexHtml(html) {
    if (!isAdminBuild) return html;
    return html
      .replace(/<title>.*?<\/title>/, '<title>Miracle Laundry Admin | Multi-Branch Portal</title>')
      .replace(
        /<meta name="apple-mobile-web-app-title" content="[^"]*"\s*\/>/,
        '<meta name="apple-mobile-web-app-title" content="Miracle Admin" />'
      )
      .replace(
        /<meta name="theme-color" content="[^"]*"\s*\/>/,
        '<meta name="theme-color" content="#4f46e5" />'
      );
  },
  writeBundle(options) {
    if (!isAdminBuild) return;
    const outDir = options.dir || path.resolve(__dirname, 'dist');
    const adminManifest = {
      id: '/admin',
      short_name: 'Miracle Admin',
      name: 'Miracle Laundry Admin',
      description: 'Miracle Laundry Multi-Branch Admin Portal',
      icons: [
        { src: '/pwa-192.png', type: 'image/png', sizes: '192x192', purpose: 'any' },
        { src: '/pwa-512.png', type: 'image/png', sizes: '512x512', purpose: 'any' },
        { src: '/logo.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
      ],
      start_url: '/admin',
      background_color: '#0f172a',
      theme_color: '#4f46e5',
      display: 'standalone',
      orientation: 'any',
      scope: '/',
    };
    fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(adminManifest, null, 2));
  },
});

export default defineConfig({
  plugins: [react(), adminPwaPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
