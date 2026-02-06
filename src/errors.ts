import { Data } from "effect";

export class SourceLoadError extends Data.TaggedError("SourceLoadError")<{
  readonly source: string;
  readonly cause: unknown;
}> {}

export class OpenApiParseError extends Data.TaggedError("OpenApiParseError")<{
  readonly source: string;
  readonly cause: unknown;
}> {}

export class OpenApiValidationError extends Data.TaggedError(
  "OpenApiValidationError",
)<{
  readonly message: string;
}> {}

export class DocsWriteError extends Data.TaggedError("DocsWriteError")<{
  readonly filePath: string;
  readonly cause: unknown;
}> {}

export type OpenApiToMarkdownError =
  | SourceLoadError
  | OpenApiParseError
  | OpenApiValidationError
  | DocsWriteError;
