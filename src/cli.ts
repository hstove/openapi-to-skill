import { Args, Command, Options } from "@effect/cli";
import { BunContext, BunRuntime } from "@effect/platform-bun";
import {
  DocsWriteError,
  OpenApiParseError,
  OpenApiValidationError,
  SourceLoadError,
} from "./errors";
import { Console, Effect, Option } from "effect";
import { generateOpenApiMarkdown } from "./generator";

const sourceArg = Args.text({ name: "source" }).pipe(
  Args.withDescription("OpenAPI file path or URL"),
);

const outputOption = Options.optional(
  Options.text("out").pipe(
    Options.withAlias("o"),
    Options.withDescription("Output directory for generated markdown docs"),
  ),
);

const indexOption = Options.optional(
  Options.text("index").pipe(
    Options.withDescription("Top-level markdown filename"),
  ),
);

const routesDirOption = Options.optional(
  Options.text("routes-dir").pipe(
    Options.withDescription("Directory name used for route-level markdown files"),
  ),
);

const formatError = (
  error:
    | SourceLoadError
    | OpenApiParseError
    | OpenApiValidationError
    | DocsWriteError,
): string => {
  switch (error._tag) {
    case "SourceLoadError":
      return `Failed to load source '${error.source}'.`;
    case "OpenApiParseError":
      return `Failed to parse source '${error.source}' as OpenAPI.`;
    case "OpenApiValidationError":
      return error.message;
    case "DocsWriteError":
      return `Failed to write '${error.filePath}'.`;
  }
};

const generateCommand = Command.make(
  "generate",
  {
    source: sourceArg,
    out: outputOption,
    index: indexOption,
    routesDir: routesDirOption,
  },
  ({ source, out, index, routesDir }) =>
    Effect.gen(function* () {
      const outputDir = Option.getOrElse(out, () => "./openapi-docs");
      const indexFileName = Option.getOrUndefined(index);
      const routesDirName = Option.getOrUndefined(routesDir);

      const result = yield* generateOpenApiMarkdown({
        source,
        outputDir,
        indexFileName,
        routesDirName,
      });

      yield* Console.log(`Wrote ${result.routeCount} route docs.`);
      yield* Console.log(`Index: ${result.indexPath}`);
    }).pipe(
      Effect.catchTags({
        SourceLoadError: (error) => Console.error(formatError(error)),
        OpenApiParseError: (error) => Console.error(formatError(error)),
        OpenApiValidationError: (error) => Console.error(formatError(error)),
        DocsWriteError: (error) => Console.error(formatError(error)),
      }),
    ),
).pipe(
  Command.withDescription(
    "Convert an OpenAPI specification into route-level markdown documents",
  ),
);

const rootCommand = Command.make("openapi-to-md", {}, () =>
  Console.log("Use 'generate' to build markdown docs from an OpenAPI spec."),
).pipe(
  Command.withDescription("OpenAPI to markdown converter for LLM-friendly browsing"),
  Command.withSubcommands([generateCommand]),
);

const cli = Command.run(rootCommand, {
  name: "openapi-to-md",
  version: "0.1.0",
});

export const runCli = (argv: ReadonlyArray<string> = process.argv): void => {
  cli(argv).pipe(Effect.provide(BunContext.layer), BunRuntime.runMain);
};
