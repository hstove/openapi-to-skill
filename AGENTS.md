---
description: Project guidance for agents working on openapi-to-md.
globs: "*.ts,*.tsx,*.js,*.jsx,package.json,README.md,AGENTS.md"
alwaysApply: false
---

# openapi-to-md Agent Context

This repository is a Bun + TypeScript + Effect CLI/library that converts OpenAPI specs into markdown docs optimized for LLM browsing.

## Mission

- Convert one OpenAPI source (file path or URL) into many markdown files.
- Produce a top-level index markdown file (default `README.md`) for discovery.
- Produce per-route markdown files with input/output schema details.
- Keep docs concise and navigable for agentic/LLM workflows.

## Runtime and Tooling Rules

- Use Bun for everything (`bun install`, `bun run`, `bun test`, `bunx`).
- Do not switch package managers.
- Keep implementation in TypeScript.
- Keep code comments minimal and only when they add clear value.

## Current Public API / CLI

- CLI entrypoint: `cli.ts`
- CLI command: `generate`
  - `openapi-to-md generate <source>`
  - options:
    - `--out` / `-o` (default `./openapi-docs`)
    - `--index` (default `README.md`)
    - `--routes-dir` (default `routes`)
- Programmatic API export: `generateOpenApiMarkdown` from `index.ts`

## Current Behavior (important)

- Accepts source from:
  - local file path
  - URL (`http://` or `https://`)
- Parses JSON first, then YAML fallback.
- Requires `openapi` string and `paths` object.
- Route title is derived from `summary` first, then `title`.
- Routes without title are intentionally skipped.
- Route markdown includes:
  - parameters
  - request body
  - responses
- Top-level markdown includes:
  - API title/version/description
  - base URLs from `servers`
  - route table with links to route files

## Internal Architecture Map

- `src/cli.ts`: Effect CLI wiring and command handling.
- `src/generator.ts`: orchestration from source -> model -> markdown files.
- `src/source-loader.ts`: local/URL source loading.
- `src/parser.ts`: OpenAPI parse + structural validation.
- `src/ref-resolver.ts`: internal `$ref` resolver (`#/...`).
- `src/operation-model.ts`: route extraction, normalization, sorting, slugs.
- `src/markdown.ts`: index and route markdown rendering.
- `src/errors.ts`: tagged error model.
- `src/types.ts`: shared types.
- `test/generator.test.ts`: integration-style generation test.

## Effect Conventions Used Here

- Prefer `Effect.fn("Name")` for named operations.
- Use `Effect.gen` and `yield*` for sequencing.
- Use tagged errors from `Data.TaggedError`.
- Use `@effect/platform` `FileSystem` in core library code.
- Provide runtime/platform layer at CLI boundary (`BunContext.layer`).

## Development Workflow

- Install: `bun install`
- Run tests: `bun test`
- Typecheck: `bun run typecheck`
- Run CLI help: `bun run cli -- --help`
- Typical run:
  - `bun run cli -- generate ./openapi.yaml --out ./llm-docs`

## Known Limitations / Near-Term Priorities

- External `$ref` files are not fully supported yet.
  - Example shape: refs into sibling component files (common in larger specs).
  - Existing resolver handles internal refs (`#/...`) only.
- Future enhancement should add robust external ref resolution while preserving current internal behavior.

## Editing Guidance for Future Agents

- Preserve the discovery-first LLM workflow.
- Avoid bloating top-level docs; keep index concise.
- Prefer stable filenames/slugs so links stay deterministic.
- Keep markdown output machine-readable and human-scannable.
- When adding new features, update `README.md` and tests in same change.
