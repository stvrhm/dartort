// The development server: compiles files when the browser asks for them. Started by scripts/dev.ts.
import { join } from 'node:path'
import { staticFiles } from 'remix/middleware/static'
import { serve } from 'remix/node-fetch-server'
import { emitServerReady } from 'remix/node-hmr/runtime'
import { createHtmlResponse } from 'remix/response/html'
import { createRouter } from 'remix/router'
import { PAGES, ROOT, SCRIPT_ENTRY, STYLE_ENTRY, createAssets, renderPage } from './assets.ts'

const PORT = 5173

const assets = createAssets({ hot: true })
const router = createRouter({ middleware: [staticFiles(join(ROOT, 'public'))] })
for (let page of PAGES) {
  router.get(page.path, async () => {
    let { href, importMap, preloads } = await assets.getScriptEntry(SCRIPT_ENTRY)
    let style = await assets.getHref(STYLE_ENTRY)
    return createHtmlResponse(
      await renderPage(page, { importMap, preloads, script: href, site: '', style }),
    )
  })
}
router.get('/assets/*', async ({ request }) => {
  let response = await assets.fetch(request)
  return response ?? new Response('Not found', { status: 404 })
})

const server = await serve({
  fetch: (request) => router.fetch(request),
  hostname: 'localhost',
  port: PORT,
})
emitServerReady()
console.log(`Dartort: ${server.url.origin}`)
