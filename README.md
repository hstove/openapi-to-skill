# openapi-to-skill

Convert OpenAPI specs into chunked Markdown docs that are easier for LLMs to browse.

Instead of handing one giant OpenAPI file to a model, this CLI produces:
- a top-level `README.md` for fast route discovery
- one markdown file per route (input + output schema details)

Routes without a title (`summary` or `title`) are skipped.

External `$ref` files are supported for both local specs and URL-based specs
when references are relative paths (for example `./components/schemas/user.yaml`).

## Install

```bash
bun install
```

## CLI Usage

Generate docs from a local file:

```bash
bunx openapi-to-skill generate ./openapi.yaml --out ./llm-docs
```

Generate docs from a URL:

```bash
bunx openapi-to-skill generate https://api.example.com/openapi.json --out ./llm-docs
```

Optional flags:
- `--index <name>`: index filename (default: `README.md`)
- `--routes-dir <name>`: route docs directory name (default: `routes`)

Generate docs as an agent skill:

```bash
bunx openapi-to-skill skill ./openapi.yaml --name example-api --description "OpenAPI docs for Example API"
```

Write to global skills directory:

```bash
bunx openapi-to-skill skill ./openapi.yaml --name example-api --description "OpenAPI docs for Example API" --global
```

`skill` output defaults to `./.agents/skills/<name>/`, or `~/.agents/skills/<name>/` when
`--global` is passed, and writes:
- `SKILL.md` (frontmatter + index content)
- route docs under `routes/` (or `--routes-dir`)

## Output Structure

```txt
llm-docs/
  README.md
  routes/
    get-users-list-users.md
    post-users-create-user.md
    ...
```

## What Goes Into `README.md`

- API title/version/description (from `info`)
- base URLs (from `servers`)
- concise route table with:
  - path
  - title
  - description
  - link to route markdown file

## Programmatic API

```ts
import { Effect } from "effect";
import { BunContext } from "@effect/platform-bun";
import { generateOpenApiMarkdown } from "openapi-to-skill";

const result = await Effect.runPromise(
  generateOpenApiMarkdown({
    source: "./openapi.yaml",
    outputDir: "./llm-docs",
  }).pipe(Effect.provide(BunContext.layer)),
);

console.log(result.indexPath);
```

## Development

```bash
bun test
bun run typecheck
```
