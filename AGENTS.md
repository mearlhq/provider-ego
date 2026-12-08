# AGENTS.md

## Development

- Use the Node.js and pnpm versions declared in `package.json`. Install with `pnpm install --frozen-lockfile --ignore-scripts`.
- Follow the public Mearl Provider contract. Keep direct browser lifecycle separate from task-session ownership. Verify creation, attachment, handoff and detachment against an isolated Agent Space when those flows change.
- Run `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm pack`. Keep the Chinese and English READMEs aligned, and report automated coverage separately from environment-specific validation.

## Delivery

- Follow the [Mearl delivery rules for standalone Providers](https://github.com/mearlhq/mearl/blob/main/docs/releases.en.md#standalone-providers). Use [the release entry point](docs/development.md#发布) for publication.
