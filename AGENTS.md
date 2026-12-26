# Agent guide

Dartort is a darts scorer: one page, no server. Games live in the browser's localStorage.

- For Remix components or browser behavior, follow [the Remix skill](.agents/skills/remix/SKILL.md). Its server and routing parts don't apply here.
- For writing any code, follow [coding standards](CODING_STANDARDS.md).
- For colors or the look of the UI, follow [the design system](DESIGN.md).
- Before the first check in a worktree, read `.setup-worktree-state`: on `running`, wait up to three minutes; if it is missing or says `failed`, run `sh scripts/setup-worktree.sh`.
- Run `node scripts/check-sandbox.ts` before you call a change done. It is `pnpm check` for the agent sandbox, where pnpm and a normal Chromium start fail. For any other script there, use `corepack pnpm <script>`.
