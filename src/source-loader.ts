import { FileSystem } from "@effect/platform";
import { Effect } from "effect";
import { SourceLoadError } from "./errors";

const urlPattern = /^https?:\/\//i;

const loadFromUrl = Effect.fn("OpenApiSource.loadFromUrl")(function* (
  source: string,
) {
  return yield* Effect.tryPromise({
    try: async () => {
      const response = await fetch(source);
      if (!response.ok) {
        throw new Error(
          `Failed to fetch ${source}: ${response.status} ${response.statusText}`,
        );
      }
      return await response.text();
    },
    catch: (cause) => new SourceLoadError({ source, cause }),
  });
});

const loadFromFile = Effect.fn("OpenApiSource.loadFromFile")(function* (
  source: string,
) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs
    .readFileString(source)
    .pipe(Effect.mapError((cause) => new SourceLoadError({ source, cause })));
});

export const loadOpenApiSource = Effect.fn("OpenApiSource.load")(function* (
  source: string,
) {
  if (urlPattern.test(source)) {
    return yield* loadFromUrl(source);
  }

  return yield* loadFromFile(source);
});
