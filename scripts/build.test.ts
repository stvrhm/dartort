import { access, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import { build } from './build.ts'

const HOST = 'http://localhost'

describe('Static build', () => {
  test('every file the page loads exists, under a name a static host can serve', async () => {
    let dir = await mkdtemp(join(tmpdir(), 'dartort-build-'))
    try {
      await build(dir)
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
      assert.ok(seen.has('/assets/app/ui/board.js'))
      assert.ok(seen.has('/assets/app/styles/compositions/flow.css'))
    } finally {
      await rm(dir, { recursive: true })
    }
  })
})
