// Builds the static site: asks the asset compiler for every file the page needs and saves the answers.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { AssetServer } from 'remix/assets'
import { PAGES, ROOT, SCRIPT_ENTRY, STYLE_ENTRY, createAssets, renderPage } from './assets.ts'

/**
 * Where a compiled file goes. Static hosts pick the file type by extension and may skip dot folders
 * and node_modules, so scripts end in .js and packages lose their place in pnpm's store. Folders
 * stay as they are, because modules import each other by relative path.
 */
function publicUrl(url: string) {
  return decodeURIComponent(url)
    .replace(/^\/assets\/npm\/.*\/node_modules\//u, '/assets/npm/')
    .replace(/\.tsx?$/u, '.js')
}

async function compile(assets: AssetServer, url: string) {
  let response = await assets.fetch(new Request(new URL(url, 'http://localhost')))
  if (response?.ok !== true) {
    throw new Error(`Could not compile ${url}`)
  }
  return response.text()
}

/** `site` is the address the build will be served from, such as `https://example.com`. */
export async function build(outDir: string, site: string) {
  let assets = createAssets({ hot: false })
  try {
    let script = await assets.getScriptEntry(SCRIPT_ENTRY)
    let scripts = [...new Set([script.href, ...script.preloads])]
    let styles = await assets.getPreloads([STYLE_ENTRY])
    let urls = [...scripts, ...styles]
    if (new Set(urls.map(publicUrl)).size !== urls.length) {
      throw new Error('Two files would be saved under the same name')
    }

    await rm(outDir, { force: true, recursive: true })
    await cp(join(ROOT, 'public'), outDir, { recursive: true })
    await Promise.all(
      urls.map(async (url) => {
        let file = join(outDir, publicUrl(url))
        await mkdir(dirname(file), { recursive: true })
        await writeFile(file, await compile(assets, url))
      }),
    )

    // Compiled modules still import the original names; the import map leads them to the saved files.
    let { imports, scopes = {} } = script.importMap
    let names = [imports, ...Object.values(scopes)].flatMap((map) => Object.entries(map))
    let renamed = new Map(scripts.map((url) => [url, publicUrl(url)]))
    for (let [name, url] of names) {
      // One list for the whole site, so a name can only mean one file.
      if ((renamed.get(name) ?? publicUrl(url)) !== publicUrl(url)) {
        throw new Error(`${name} means two different files`)
      }
      renamed.set(name, publicUrl(url))
    }
    let pageAssets = {
      importMap: { imports: Object.fromEntries(renamed) },
      preloads: scripts.map(publicUrl),
      script: publicUrl(script.href),
      site,
      style: await assets.getHref(STYLE_ENTRY),
    }
    await Promise.all(
      PAGES.map(async (page) => {
        let dir = join(outDir, page.path)
        await mkdir(dir, { recursive: true })
        await writeFile(join(dir, 'index.html'), await renderPage(page, pageAssets))
      }),
    )
  } finally {
    await assets.close()
  }
}

if (import.meta.main) {
  // Netlify sets URL to the site's main address.
  await build(join(ROOT, 'dist'), process.env.URL ?? '')
}
