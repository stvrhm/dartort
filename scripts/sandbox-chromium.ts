// Loaded before the page tests by scripts/check-sandbox.ts. The agent sandbox stops Chromium from
// starting its helper processes, so this makes Playwright start it as a single process. Remix's
// test runner has no option for launch arguments.
import { chromium } from 'playwright'

const SINGLE_PROCESS = ['--single-process', '--no-zygote', '--in-process-gpu']
const launch = chromium.launch.bind(chromium)

chromium.launch = (options = {}) =>
  launch({ ...options, args: [...(options.args ?? []), ...SINGLE_PROCESS] })
