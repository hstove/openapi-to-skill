import { describe, expect, test } from "bun:test";
import { BunContext } from "@effect/platform-bun";
import { Effect } from "effect";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateOpenApiMarkdown } from "../src";

const EXAMPLE_SPEC = `openapi: 3.0.3
info:
  title: Example API
  version: 1.0.0
servers:
  - url: https://api.example.com
paths:
  /users:
    get:
      summary: List users
      description: Returns a list of users
      responses:
        '200':
          description: Successful response
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/User'
  /ignored:
    get:
      description: This route has no summary so it is skipped
      responses:
        '200':
          description: OK
components:
  schemas:
    User:
      type: object
      properties:
        id:
          type: string
`;

describe("generateOpenApiMarkdown", () => {
  test("generates index and route files from a spec file", async () => {
    const tempDir = await mkdtemp(path.join(tmpdir(), "openapi-to-md-"));

    try {
      const specPath = path.join(tempDir, "spec.yaml");
      const outputDir = path.join(tempDir, "docs");
      await writeFile(specPath, EXAMPLE_SPEC, "utf8");

      const result = await Effect.runPromise(
        generateOpenApiMarkdown({
          source: specPath,
          outputDir,
        }).pipe(Effect.provide(BunContext.layer)),
      );

      expect(result.routeCount).toBe(1);
      expect(result.routes[0]?.title).toBe("List users");

      const indexContent = await readFile(path.join(outputDir, "README.md"), "utf8");
      expect(indexContent).toContain("# Example API");
      expect(indexContent).toContain("`GET /users`");
      expect(indexContent).not.toContain("/ignored");

      const routePath = path.join(outputDir, result.routes[0]!.relativePath);
      const routeContent = await readFile(routePath, "utf8");
      expect(routeContent).toContain("## Input Schema");
      expect(routeContent).toContain("## Output Schema");
      expect(routeContent).toContain('"id"');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
