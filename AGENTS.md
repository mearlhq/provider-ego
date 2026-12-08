# AGENTS.md

## Development

- Use the Node.js and pnpm versions declared in `package.json`. Install with `pnpm install --frozen-lockfile --ignore-scripts`.
- Follow the public Mearl Provider contract. Keep direct browser lifecycle separate from task-session ownership. Verify creation, attachment, handoff and detachment against an isolated Agent Space when those flows change.
- Run `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm pack`. Keep the Chinese and English READMEs aligned, and report automated coverage separately from environment-specific validation.

## Delivery

- Develop directly on `main` when permitted. Use a `codex/` branch only when branch protection, required review, or unrelated changes make isolation necessary.
- Use concise English Conventional Commit messages. Follow CI for the exact candidate and publish the verified artifact as described in [the development guide](docs/development.md).
