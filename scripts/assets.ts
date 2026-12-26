// How Remix's asset compiler turns app/ into files a browser can run, for the dev server and the build.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createAssetServer } from 'remix/assets'
import type { AssetServer } from 'remix/assets'
import { componentHmr } from 'remix/component-hmr/assets'
import { LANGUAGE_PATHS } from '../app/address.ts'
import { TEXTS } from '../app/texts.ts'
import type { Language } from '../app/texts.ts'

export const ROOT = join(import.meta.dirname, '..')
export const SCRIPT_ENTRY = 'app/main.tsx'
export const STYLE_ENTRY = 'app/styles/app.css'
const PAGE_MARKER = '<!-- assets -->'

interface Page {
  readonly path: string
  /** What the page says before the app starts, and to search engines. */
  readonly language: Language
}
/** Every address of the site. They all load the same app. */
export const PAGES: readonly Page[] = [
  { language: 'en', path: '/' },
  { language: 'de', path: LANGUAGE_PATHS.de },
  { language: 'en', path: LANGUAGE_PATHS.en },
]
const LOCALES: Readonly<Record<Language, string>> = { de: 'de_DE', en: 'en_US' }

/** With `hot`, open pages update when a file is saved; that only works under scripts/dev.ts. */
export function createAssets({ hot }: { readonly hot: boolean }): AssetServer {
  return createAssetServer({
    allowFiles: ['app/**'],
    allowPackages: ['remix'],
    basePath: '/assets',
    denyFiles: ['app/**/*.test.*'],
    hmr: hot
      ? {
          channel: async () => (await import('remix/node-hmr/runtime')).createBrowserHmrChannel(),
          moduleImporter: 'remix/multiple-import-maps-polyfill',
        }
      : undefined,
    minify: !hot,
    rootDir: ROOT,
    scripts: { loaders: hot ? [componentHmr()] : undefined },
    sourceMaps: hot ? 'external' : undefined,
    // Browsers from about 2023 on, the first with import maps everywhere.
    target: { chrome: '111', edge: '111', firefox: '114', ios: '16.4', safari: '16.4' },
    watch: hot,
  })
}

interface PageAssets {
  readonly importMap: DeepReadonly<Awaited<ReturnType<AssetServer['getImportMap']>>>
  readonly preloads: readonly string[]
  readonly script: string
  /** The site's address without a slash at the end, for links that must be complete; empty if unknown. */
  readonly site: string
  readonly style: string
}
type DeepReadonly<T> = { readonly [Key in keyof T]: DeepReadonly<T[Key]> }
/** Fills index.html with a page's address and texts, and the tags that load the app. */
export async function renderPage(
  { language, path }: Page,
  { importMap, preloads, script, site, style }: PageAssets,
) {
  let page = await readFile(join(ROOT, 'index.html'), 'utf8')
  if (!page.includes(PAGE_MARKER)) {
    throw new Error(`index.html has no ${PAGE_MARKER}`)
  }
  let tags = [
    `<link rel="stylesheet" href="${style}" />`,
    `<script type="importmap">${JSON.stringify(importMap)}</script>`,
    ...preloads.map((url) => `<link rel="modulepreload" href="${url}" />`),
    `<script type="module" src="${script}"></script>`,
  ]
  let texts = TEXTS[language]
  let values = new Map([
    ['DESCRIPTION', texts.description],
    ['LANGUAGE', language],
    ['LOCALE', LOCALES[language]],
    ['PATH', path],
    ['PREVIEW_DESCRIPTION', texts.previewDescription],
    ['PREVIEW_IMAGE', texts.previewImage],
    ['PREVIEW_TITLE', texts.previewTitle],
    ['SITE', site],
    ['TITLE', texts.title],
  ])
  return page
    .replaceAll(/%(?<name>[A-Z_]+)%/gu, (marker, name: string) => {
      let value = values.get(name)
      if (value === undefined) {
        throw new Error(`index.html asks for an unknown ${marker}`)
      }
      return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    })
    .replace(PAGE_MARKER, () => tags.join('\n    '))
}
