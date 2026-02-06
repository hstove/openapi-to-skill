import { FileSystem } from "@effect/platform";
import { Effect } from "effect";
import path from "node:path";
import YAML from "yaml";
import { OpenApiParseError, SourceLoadError } from "./errors";
import { loadOpenApiSource } from "./source-loader";

const urlPattern = /^https?:\/\//i;

const isRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const decodePointerSegment = (segment: string): string =>
  segment.replace(/~1/g, "/").replace(/~0/g, "~");

const resolvePointer = (document: unknown, pointer: string): unknown => {
  if (!pointer.startsWith("/")) {
    return undefined;
  }

  const pathSegments = pointer
    .slice(1)
    .split("/")
    .map((segment) => decodePointerSegment(segment));

  let current: unknown = document;
  for (const segment of pathSegments) {
    if (!isRecord(current) && !Array.isArray(current)) {
      return undefined;
    }

    if (Array.isArray(current)) {
      const index = Number.parseInt(segment, 10);
      if (!Number.isInteger(index)) {
        return undefined;
      }

      current = current[index];
    } else {
      current = current[segment];
    }
  }

  return current;
};

const parseDocument = Effect.fn("OpenApiRefs.parseDocument")(function* (
  source: string,
  sourceText: string,
) {
  return yield* Effect.try({
    try: () => {
      try {
        return JSON.parse(sourceText);
      } catch {
        return YAML.parse(sourceText);
      }
    },
    catch: (cause) => new OpenApiParseError({ source, cause }),
  });
});

const normalizeSource = (source: string): string => {
  if (urlPattern.test(source)) {
    return new URL(source).toString();
  }

  return path.resolve(source);
};

const resolveReferencedSource = (
  currentSource: string,
  sourcePart: string,
): string => {
  if (sourcePart.length === 0) {
    return currentSource;
  }

  if (urlPattern.test(sourcePart)) {
    return new URL(sourcePart).toString();
  }

  if (urlPattern.test(currentSource)) {
    return new URL(sourcePart, currentSource).toString();
  }

  return path.resolve(path.dirname(currentSource), sourcePart);
};

const getReferencedValue = (
  document: unknown,
  pointer: string | undefined,
): unknown => {
  if (pointer === undefined || pointer === "") {
    return document;
  }

  return resolvePointer(document, pointer);
};

export const resolveExternalRefs = Effect.fn("OpenApiRefs.resolveExternal")(
  function* (source: string, document: Record<string, unknown>) {
    const normalizedSource = normalizeSource(source);
    const documentCache = new Map<string, unknown>([
      [normalizedSource, document],
    ]);

    const loadDocument = Effect.fn("OpenApiRefs.loadDocument")(function* (
      documentSource: string,
    ) {
      if (documentCache.has(documentSource)) {
        return documentCache.get(documentSource);
      }

      const documentText = yield* loadOpenApiSource(documentSource);
      const parsedDocument = yield* parseDocument(documentSource, documentText);
      documentCache.set(documentSource, parsedDocument);
      return parsedDocument;
    });

    const resolveNode: (
      currentSource: string,
      currentDocument: unknown,
      node: unknown,
      activeRefs: ReadonlySet<string>,
    ) => Effect.Effect<
      unknown,
      OpenApiParseError | SourceLoadError,
      FileSystem.FileSystem
    > = (currentSource, currentDocument, node, activeRefs) =>
      Effect.gen(function* () {
        if (Array.isArray(node)) {
          const resolvedItems: Array<unknown> = [];
          for (const item of node) {
            resolvedItems.push(
              yield* resolveNode(currentSource, currentDocument, item, activeRefs),
            );
          }

          return resolvedItems;
        }

        if (!isRecord(node)) {
          return node;
        }

        const ref = typeof node.$ref === "string" ? node.$ref : undefined;
        if (ref) {
          const hashIndex = ref.indexOf("#");
          const sourcePart = hashIndex >= 0 ? ref.slice(0, hashIndex) : ref;
          const pointerPart = hashIndex >= 0 ? ref.slice(hashIndex + 1) : undefined;
          const referencedSource = resolveReferencedSource(currentSource, sourcePart);
          const activeRef = `${referencedSource}#${pointerPart ?? ""}`;

          if (activeRefs.has(activeRef)) {
            return { $ref: ref };
          }

          const referencedDocument =
            referencedSource === currentSource
              ? currentDocument
              : yield* loadDocument(referencedSource);
          const referencedValue = getReferencedValue(referencedDocument, pointerPart);

          if (referencedValue !== undefined) {
            const nextRefs = new Set(activeRefs);
            nextRefs.add(activeRef);

            const resolvedReference = yield* resolveNode(
              referencedSource,
              referencedDocument,
              referencedValue,
              nextRefs,
            );
            const siblingEntries = Object.entries(node).filter(
              ([key]) => key !== "$ref",
            );

            if (siblingEntries.length === 0) {
              return resolvedReference;
            }

            if (isRecord(resolvedReference)) {
              const resolvedSiblings: Array<[string, unknown]> = [];
              for (const [key, value] of siblingEntries) {
                resolvedSiblings.push([
                  key,
                  yield* resolveNode(currentSource, currentDocument, value, nextRefs),
                ]);
              }

              return {
                ...resolvedReference,
                ...Object.fromEntries(resolvedSiblings),
              };
            }

            return resolvedReference;
          }
        }

        const resolvedEntries: Array<[string, unknown]> = [];
        for (const [key, value] of Object.entries(node)) {
          resolvedEntries.push([
            key,
            yield* resolveNode(currentSource, currentDocument, value, activeRefs),
          ]);
        }

        return Object.fromEntries(resolvedEntries);
      });

    const resolved = yield* resolveNode(
      normalizedSource,
      document,
      document,
      new Set<string>(),
    );

    return isRecord(resolved) ? resolved : document;
  },
);
