import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const srcPath = decodeURIComponent(new URL('./src', import.meta.url).pathname).replace(
    /^\/([A-Za-z]:)/,
    '$1'
  );

  return {
    base: env.VITE_BASE_PATH || './',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': srcPath,
      },
    },
  };
});
