import { FileSystem } from "@effect/platform";
import { Effect } from "effect";
import path from "node:path";
import { DocsWriteError } from "./errors";
import { resolveExternalRefs } from "./external-ref-resolver";
import { renderIndexMarkdown, renderRouteMarkdown } from "./markdown";
import { buildDocsModel } from "./operation-model";
import { parseOpenApiSpec } from "./parser";
import { loadOpenApiSource } from "./source-loader";
import type {
  GenerateOpenApiMarkdownOptions,
  GenerateOpenApiMarkdownResult,
} from "./types";

const DEFAULT_INDEX_FILE = "README.md";
const DEFAULT_ROUTES_DIR = "routes";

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

    const sourceText = yield* loadOpenApiSource(options.source);
    const parsedSpec = yield* parseOpenApiSpec(options.source, sourceText);
    const resolvedSpec = yield* resolveExternalRefs(options.source, parsedSpec);
    const model = buildDocsModel(resolvedSpec, routesDirName);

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
