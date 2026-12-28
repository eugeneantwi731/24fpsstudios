import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import { fileURLToPath } from 'url';

// Stamped on each release, so the apps can say which one they are and notice a newer one.
const built = new Date().toISOString();
const buildId = (process.env.CF_PAGES_COMMIT_SHA ?? '').slice(0, 7) || Date.now().toString(36);

export default defineConfig({
  site: 'https://24fpsstudios.com',
  output: 'server',
  redirects: { '/work': '/projects' },
  adapter: cloudflare({
    imageService: 'passthrough',
    sessionKVBindingName: undefined,
  }),
  vite: {
    define: { __BUILT__: JSON.stringify(built), __BUILD_ID__: JSON.stringify(buildId) },
    resolve: {
      alias: {
        'src': fileURLToPath(new URL('./src', import.meta.url))
      }
    }
  }
});