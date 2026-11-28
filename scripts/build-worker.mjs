import { build } from 'esbuild'
import { writeFileSync } from 'node:fs'

await build({
  entryPoints: ['src/server/index.ts'],
  outfile: 'dist/_worker.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'neutral',
  mainFields: ['module', 'main'],
  conditions: ['worker', 'browser'],
  minify: true,
  legalComments: 'none',
  logLevel: 'info',
})

// Let Cloudflare Pages serve hashed static assets directly instead of
// invoking the Worker for every request.
writeFileSync(
  'dist/_routes.json',
  JSON.stringify(
    {
      version: 1,
      include: ['/*'],
      exclude: ['/assets/*', '/static/*', '/favicon.svg', '/robots.txt'],
    },
    null,
    2,
  ),
)
