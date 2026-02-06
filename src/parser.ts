import { Effect } from "effect";
import YAML from "yaml";
import { OpenApiParseError, OpenApiValidationError } from "./errors";

const isRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseSpecString = (sourceText: string): unknown => {
  try {
    return JSON.parse(sourceText);
  } catch {
    return YAML.parse(sourceText);
  }
};

const validateOpenApiObject = Effect.fn("OpenApiParser.validate")(function* (
  parsed: unknown,
) {
  if (!isRecord(parsed)) {
    return yield* Effect.fail(
      new OpenApiValidationError({
        message: "OpenAPI document root must be an object.",
      }),
    );
  }

  if (typeof parsed.openapi !== "string") {
    return yield* Effect.fail(
      new OpenApiValidationError({
        message: "Missing required 'openapi' version string.",
      }),
    );
  }

  if (!isRecord(parsed.paths)) {
    return yield* Effect.fail(
      new OpenApiValidationError({
        message: "Missing required 'paths' object.",
      }),
    );
  }

  return parsed;
});

export const parseOpenApiSpec = Effect.fn("OpenApiParser.parse")(function* (
  source: string,
  sourceText: string,
) {
  const parsed = yield* Effect.try({
    try: () => parseSpecString(sourceText),
    catch: (cause) => new OpenApiParseError({ source, cause }),
  });

  return yield* validateOpenApiObject(parsed);
});
