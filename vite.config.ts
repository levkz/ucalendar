import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

const PROD_CLIENT_ID =
  '589445780622-h7qseh3gdif2tl5un3skltg657fp5ajh.apps.googleusercontent.com';
const DEV_CLIENT_ID =
  '589445780622-jm3m5crqiekcdptpabubuc7mmu5m47l7.apps.googleusercontent.com';

export default defineConfig(({ mode }) => {
  const isProd = mode === 'production';
  const { key, ...baseManifest } = manifest;

  return {
    plugins: [
      solid(),
      crx({
        manifest: {
          ...baseManifest,
          ...(isProd ? {} : { key }),
          oauth2: {
            ...manifest.oauth2,
            client_id: isProd ? PROD_CLIENT_ID : DEV_CLIENT_ID,
          },
        },
      }),
    ],
    build: {
      target: 'es2022',
      outDir: isProd ? 'dist-prod' : 'dist',
      emptyOutDir: true,
    },
  };
});
