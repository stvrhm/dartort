import { access, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import { TEXTS } from '../app/texts.ts'
import { build } from './build.ts'

const HOST = 'http://localhost'
const SITE = 'https://darts.example'

describe('Static build', () => {
  test('every file the page loads exists, under a name a static host can serve', async () => {
    let dir = await mkdtemp(join(tmpdir(), 'dartort-build-'))
    try {
      await build(dir, SITE)
      let page = await readFile(join(dir, 'index.html'), 'utf8')
      let map: { imports: Record<string, string> } = JSON.parse(
        /<script type="importmap">(?<json>.*?)<\/script>/u.exec(page)!.groups!.json,
      )
      let entry = /<script type="module" src="(?<src>[^"]+)"/u.exec(page)!.groups!.src
      let style = /<link rel="stylesheet" href="(?<href>[^"]+)"/u.exec(page)!.groups!.href

      // Follow the imports the way a browser does.
      let seen = new Set([entry, style])
      for (let url of seen) {
        assert.match(url, /\.(?:js|css)$/u)
        assert.doesNotMatch(url, /\/\.|node_modules/u)
        let source = await readFile(join(dir, url), 'utf8')
        for (let found of source.matchAll(/(?:from|@?import)\s*\(?"(?<name>[^"]+)"/gu)) {
          let { name } = found.groups!
          let { pathname } = new URL(name, HOST + url)
          seen.add(map.imports[name] ?? map.imports[pathname] ?? pathname)
        }
      }
      // The icons in the page, and the images in the components.
      let header = await readFile(join(dir, 'assets/app/ui/header.js'), 'utf8')
      let images = [...(page + header).matchAll(/["'`](?<url>\/(?:logos\/|favicon)[^"'`]+)/gu)]
      assert.equal(images.length, 5)
      for (let image of images) {
        await access(join(dir, image.groups!.url))
      }
      // What search engines and link previews read, on every page.
      for (let [path, language] of [
        ['/', 'en'],
        ['/de/', 'de'],
        ['/en/', 'en'],
      ] as const) {
        let html = await readFile(join(dir, path, 'index.html'), 'utf8')
        let image = `/og-image-${language}.png`
        for (let tag of [
          `<html lang="${language}">`,
          `<title>${TEXTS[language].title}</title>`,
          `<meta name="description" content="${TEXTS[language].description}" />`,
          `<link rel="canonical" href="${SITE}${path}" />`,
          `<link rel="alternate" hreflang="de" href="${SITE}/de/" />`,
          `<link rel="alternate" hreflang="en" href="${SITE}/en/" />`,
          `<link rel="alternate" hreflang="x-default" href="${SITE}/" />`,
          `<meta property="og:image" content="${SITE}${image}" />`,
          `<script type="module" src="${entry}"></script>`,
        ]) {
          assert.ok(html.includes(tag), `${path} has ${tag}`)
        }
        assert.doesNotMatch(html, /noindex|%[A-Z_]+%/u)
        await access(join(dir, image))
      }
      assert.ok(seen.has('/assets/app/ui/board.js'))
      assert.ok(seen.has('/assets/app/styles/compositions/flow.css'))
    } finally {
      await rm(dir, { recursive: true })
    }
  })
})
