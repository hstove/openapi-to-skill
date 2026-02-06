import { FileSystem } from "@effect/platform";
import { Effect } from "effect";
import path from "node:path";
import { DocsWriteError, OpenApiValidationError } from "./errors";
import { resolveExternalRefs } from "./external-ref-resolver";
import {
  renderIndexMarkdown,
  renderRouteMarkdown,
  renderSkillMarkdown,
} from "./markdown";
import { buildDocsModel } from "./operation-model";
import { parseOpenApiSpec } from "./parser";
import { loadOpenApiSource } from "./source-loader";
import type {
  GenerateOpenApiMarkdownOptions,
  GenerateOpenApiMarkdownResult,
  GenerateOpenApiSkillOptions,
  GenerateOpenApiSkillResult,
} from "./types";

const DEFAULT_INDEX_FILE = "README.md";
const DEFAULT_ROUTES_DIR = "routes";
const SKILL_FILE = "SKILL.md";
const SKILL_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const buildModelFromSource = Effect.fn("OpenApiDocs.buildModelFromSource")(
  function* (source: string, routesDirName: string) {
    const sourceText = yield* loadOpenApiSource(source);
    const parsedSpec = yield* parseOpenApiSpec(source, sourceText);
    const resolvedSpec = yield* resolveExternalRefs(source, parsedSpec);
    return buildDocsModel(resolvedSpec, routesDirName);
  },
);

const validateSkillMetadata = (
  skillName: string,
  skillDescription: string,
): Effect.Effect<void, OpenApiValidationError> =>
  Effect.gen(function* () {
  if (!SKILL_NAME_PATTERN.test(skillName)) {
    return yield* Effect.fail(
      new OpenApiValidationError({
        message: "Invalid skill name. It must match ^[a-z0-9]+(-[a-z0-9]+)*$.",
      }),
    );
  }

  if (skillDescription.length === 0 || skillDescription.length > 1024) {
    return yield* Effect.fail(
      new OpenApiValidationError({
        message: "Invalid skill description. It must be 1-1024 characters.",
      }),
    );
  }
});

const writeFile = Effect.fn("OpenApiDocs.writeFile")(function* (
  filePath: string,
  content: string,
) {
  const fs = yield* FileSystem.FileSystem;
  yield* fs
    .writeFileString(filePath, content)
    .pipe(Effect.mapError((cause) => new DocsWriteError({ filePath, cause })));
});

export const generateOpenApiMarkdown = Effect.fn("OpenApiDocs.generate")(
  function* (options: GenerateOpenApiMarkdownOptions) {
    const fs = yield* FileSystem.FileSystem;

    const indexFileName = options.indexFileName ?? DEFAULT_INDEX_FILE;
    const routesDirName = options.routesDirName ?? DEFAULT_ROUTES_DIR;

    const model = yield* buildModelFromSource(options.source, routesDirName);

    const outputDir = options.outputDir;
    const routesOutputDir = path.join(outputDir, routesDirName);
    const indexPath = path.join(outputDir, indexFileName);

    yield* fs
      .makeDirectory(routesOutputDir, { recursive: true })
      .pipe(
        Effect.mapError((cause) =>
          new DocsWriteError({ filePath: routesOutputDir, cause }),
        ),
      );

    for (const route of model.routes) {
      const routeFilePath = path.join(outputDir, route.relativePath);
      const routeMarkdown = renderRouteMarkdown(route);
      yield* writeFile(routeFilePath, routeMarkdown);
    }

    yield* writeFile(indexPath, renderIndexMarkdown(model));

    return {
      outputDir,
      indexPath,
      routeCount: model.routes.length,
      routes: model.routes,
    } satisfies GenerateOpenApiMarkdownResult;
  },
);

export const generateOpenApiSkillMarkdown = Effect.fn("OpenApiDocs.generateSkill")(
  function* (options: GenerateOpenApiSkillOptions) {
    yield* validateSkillMetadata(options.skillName, options.skillDescription);

    const fs = yield* FileSystem.FileSystem;
    const routesDirName = options.routesDirName ?? DEFAULT_ROUTES_DIR;
    const model = yield* buildModelFromSource(options.source, routesDirName);

    const outputDir = options.outputDir;
    const routesOutputDir = path.join(outputDir, routesDirName);
    const skillPath = path.join(outputDir, SKILL_FILE);

    yield* fs
      .makeDirectory(routesOutputDir, { recursive: true })
      .pipe(
        Effect.mapError((cause) =>
          new DocsWriteError({ filePath: routesOutputDir, cause }),
        ),
      );

    for (const route of model.routes) {
      const routeFilePath = path.join(outputDir, route.relativePath);
      const routeMarkdown = renderRouteMarkdown(route);
      yield* writeFile(routeFilePath, routeMarkdown);
    }

    const skillMarkdown = renderSkillMarkdown(
      model,
      options.skillName,
      options.skillDescription,
    );
    yield* writeFile(skillPath, skillMarkdown);

    return {
      outputDir,
      skillPath,
      routeCount: model.routes.length,
      routes: model.routes,
    } satisfies GenerateOpenApiSkillResult;
  },
);
