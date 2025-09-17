# Repository Guidelines

## Project Structure & Modules
- `src/` — NestJS source (modules, controllers, services). Entrypoint: `src/main.ts`.
- `dist/` — compiled output (do not edit).
- Config: `nest-cli.json`, `tsconfig*.json`, `biome.json`.
- Tests (when added): `src/**/*.spec.ts` alongside implementation files.

## Build, Test, and Development
- `pnpm install` — install dependencies.
- `pnpm dev` — start API with watch mode at `http://localhost:3000`.
- `pnpm build` — compile TypeScript to `dist/` using SWC.
- `pnpm start:prod` — run compiled app (`node dist/main`).
- `pnpm lint` — format + lint with Biome (fixes imports, style, basic issues).
- `pnpm exec jest` — run tests (use `--watch` for TDD). Add a `jest.config.ts` if needed.

## Coding Style & Naming
- TypeScript, 2‑space indent, single quotes, wide line width (300) — enforced by `biome.json`.
- No unused imports/variables (Biome errors).
- File names: `kebab-case` (e.g., `users.controller.ts`).
- Classes/Providers: `PascalCase`; variables/functions: `camelCase`.
- Nest patterns: suffix files with `.module.ts`, `.controller.ts`, `.service.ts`.
- Keep modules small and cohesive; prefer constructor injection over static access.

## Testing Guidelines
- Framework: Jest (+ `ts-jest` available). Place specs next to code: `foo.service.spec.ts`.
- Tests should cover controllers’ routes and services’ behavior; mock external IO.
- Commands: `pnpm exec jest`, `pnpm exec jest --watch`. Add coverage flags if required (`--coverage`).

## Commit & Pull Requests
- Commit style follows Conventional Commits (e.g., `feat: add health endpoint`).
- Scope when useful (e.g., `feat(users): create DTOs`).
- PRs must include: concise description, linked issue (if any), test notes, and screenshots of API responses (when UI-less, attach curl/Insomnia examples).
- Keep PRs focused and small; include migration notes if breaking changes.

## Security & Configuration
- Do not commit secrets. Use environment variables (e.g., `.env` locally) and read via `process.env`.
- Validate config early (e.g., a dedicated `ConfigModule` or bootstrap checks).
- Never expose stack traces in production; run `pnpm build && pnpm start:prod` for prod parity.

