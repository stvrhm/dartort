// Serves the finished build in dist, to check it before deploying.
import { join } from 'node:path'
import { staticFiles } from 'remix/middleware/static'
import { serve } from 'remix/node-fetch-server'
import { createRouter } from 'remix/router'
import { ROOT } from './assets.ts'

const PORT = 4173

const router = createRouter({
  middleware: [staticFiles(join(ROOT, 'dist'), { index: ['index.html'] })],
})
const server = await serve({
  fetch: (request) => router.fetch(request),
  hostname: 'localhost',
  port: PORT,
})
console.log(`Build preview: ${server.url.origin}`)
