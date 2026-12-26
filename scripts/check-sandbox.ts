// The checks of `pnpm check`, for the agent sandbox: `node scripts/check-sandbox.ts`. It calls the
// tools directly, because pnpm can fail there, and starts Chromium as a single process. The checks
// run at the same time, and only a failed one prints its output.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.join(import.meta.dirname, '..')
const PRELOAD = pathToFileURL(path.join(import.meta.dirname, 'sandbox-chromium.ts')).href

const CHECKS = {
  format: 'oxfmt --check app scripts test index.html',
  knip: 'knip --dependencies --exports --files --cycles',
  lint: 'oxlint --max-warnings=0 app scripts test',
  'page tests': 'remix test --type browser',
  tests: 'remix test --type server',
  typecheck: 'tsc --noEmit',
}

function run(name: string, command: string): Promise<boolean> {
  let [tool, ...args] = command.split(' ')
  let env = { ...process.env }
  if (tool === 'remix') {
    env.NODE_ENV = 'test'
  }
  if (name === 'page tests') {
    env.NODE_OPTIONS = `--import=${PRELOAD}`
  }
  let child = spawn(path.join(ROOT, 'node_modules/.bin', tool), args, { cwd: ROOT, env })
  let output = ''
  child.stdout.on('data', (chunk) => {
    output += String(chunk)
  })
  child.stderr.on('data', (chunk) => {
    output += String(chunk)
  })
  return new Promise((resolve) => {
    child.on('error', (error) => {
      output += `${error.message}\nRun sh scripts/setup-worktree.sh first.\n`
    })
    child.on('close', (code) => {
      let passed = code === 0
      console.log(passed ? `✓ ${name}` : `✗ ${name}\n${output}`)
      resolve(passed)
    })
  })
}

const results = await Promise.all(
  Object.entries(CHECKS).map(([name, command]) => run(name, command)),
)
process.exitCode = results.every(Boolean) ? 0 : 1
