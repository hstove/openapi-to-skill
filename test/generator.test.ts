import { describe, expect, test } from "bun:test";
import { BunContext } from "@effect/platform-bun";
import { Effect } from "effect";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateOpenApiMarkdown, generateOpenApiSkillMarkdown } from "../src";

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

const MULTI_FILE_SPEC = `openapi: 3.0.3
info:
  title: Multi File API
  version: 1.0.0
paths:
  /users:
    get:
      summary: List users
      parameters:
        - $ref: ./components/parameters/limit.yaml
      responses:
        '200':
          description: Successful response
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
components:
  schemas:
    User:
      $ref: ./components/schemas/shared.yaml#/User
`;

const SHARED_SCHEMA = `User:
  type: object
  required:
    - id
    - name
  properties:
    id:
      $ref: ./user-id.yaml
    name:
      type: string
`;

const USER_ID_SCHEMA = `type: string
pattern: '^[a-z0-9-]+$'
`;

const LIMIT_PARAMETER = `name: limit
in: query
required: false
schema:
  $ref: ../schemas/limit.yaml
`;

const LIMIT_SCHEMA = `type: integer
minimum: 1
maximum: 100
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

  test("resolves external refs across sibling component files", async () => {
    const tempDir = await mkdtemp(path.join(tmpdir(), "openapi-to-md-"));

    try {
      const specPath = path.join(tempDir, "spec.yaml");
      const outputDir = path.join(tempDir, "docs");
      const schemaDir = path.join(tempDir, "components", "schemas");
      const parameterDir = path.join(tempDir, "components", "parameters");

      await mkdir(schemaDir, { recursive: true });
      await mkdir(parameterDir, { recursive: true });

      await writeFile(specPath, MULTI_FILE_SPEC, "utf8");
      await writeFile(path.join(schemaDir, "shared.yaml"), SHARED_SCHEMA, "utf8");
      await writeFile(path.join(schemaDir, "user-id.yaml"), USER_ID_SCHEMA, "utf8");
      await writeFile(
        path.join(parameterDir, "limit.yaml"),
        LIMIT_PARAMETER,
        "utf8",
      );
      await writeFile(path.join(schemaDir, "limit.yaml"), LIMIT_SCHEMA, "utf8");

      const result = await Effect.runPromise(
        generateOpenApiMarkdown({
          source: specPath,
          outputDir,
        }).pipe(Effect.provide(BunContext.layer)),
      );

      expect(result.routeCount).toBe(1);

      const routePath = path.join(outputDir, result.routes[0]!.relativePath);
      const routeContent = await readFile(routePath, "utf8");
      expect(routeContent).toContain('"name": "limit"');
      expect(routeContent).toContain('"maximum": 100');
      expect(routeContent).toContain('"id"');
      expect(routeContent).toContain('"pattern": "^[a-z0-9-]+$"');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test("generates skill output with required frontmatter", async () => {
    const tempDir = await mkdtemp(path.join(tmpdir(), "openapi-to-md-"));

    try {
      const specPath = path.join(tempDir, "spec.yaml");
      const outputDir = path.join(tempDir, ".agents", "skills", "example-api");
      await writeFile(specPath, EXAMPLE_SPEC, "utf8");

      const result = await Effect.runPromise(
        generateOpenApiSkillMarkdown({
          source: specPath,
          outputDir,
          skillName: "example-api",
          skillDescription: "OpenAPI docs for the Example API.",
        }).pipe(Effect.provide(BunContext.layer)),
      );

      expect(result.routeCount).toBe(1);

      const skillContent = await readFile(path.join(outputDir, "SKILL.md"), "utf8");
      expect(skillContent).toContain("---");
      expect(skillContent).toContain('name: "example-api"');
      expect(skillContent).toContain(
        'description: "OpenAPI docs for the Example API."',
      );
      expect(skillContent).toContain("# Example API");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
