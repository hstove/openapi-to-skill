import type { BuildDocsModel, HttpMethod, RouteOperationDoc } from "./types";
import { resolveInternalRefs } from "./ref-resolver";

const HTTP_METHODS: ReadonlyArray<HttpMethod> = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
];

const isRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  isRecord(value) ? value : undefined;

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;

const asArray = (value: unknown): ReadonlyArray<unknown> =>
  Array.isArray(value) ? value : [];

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "")
    .slice(0, 120) || "route";

const createSlugGenerator = () => {
  const counts = new Map<string, number>();

  return (base: string): string => {
    const existing = counts.get(base) ?? 0;
    counts.set(base, existing + 1);
    return existing === 0 ? base : `${base}-${existing + 1}`;
  };
};

const toMethodLabel = (method: HttpMethod): Uppercase<HttpMethod> =>
  method.toUpperCase() as Uppercase<HttpMethod>;

export const buildDocsModel = (
  spec: Record<string, unknown>,
  routesDirName: string,
): BuildDocsModel => {
  const info = asRecord(spec.info);
  const title = asString(info?.title) ?? "API Documentation";
  const version = asString(info?.version);
  const description = asString(info?.description);

  const servers = asArray(spec.servers)
    .map((server) => asRecord(server))
    .filter((server): server is Record<string, unknown> => !!server)
    .flatMap((server) => {
      const url = asString(server.url);
      if (!url) {
        return [];
      }

      return [
        {
          url,
          description: asString(server.description),
        },
      ];
    });

  const paths = asRecord(spec.paths) ?? {};
  const withUniqueSlug = createSlugGenerator();
  const routes: Array<RouteOperationDoc> = [];

  for (const [routePath, pathItemUnknown] of Object.entries(paths)) {
    const pathItem = asRecord(resolveInternalRefs(spec, pathItemUnknown));
    if (!pathItem) {
      continue;
    }

    const pathParameters = asArray(pathItem.parameters).map((parameter) =>
      resolveInternalRefs(spec, parameter),
    );

    for (const method of HTTP_METHODS) {
      const operation = asRecord(resolveInternalRefs(spec, pathItem[method]));
      if (!operation) {
        continue;
      }

      const title = asString(operation.summary) ?? asString(operation.title);
      if (!title) {
        continue;
      }

      const description = asString(operation.description);
      const operationParameters = asArray(operation.parameters).map(
        (parameter) => resolveInternalRefs(spec, parameter),
      );

      const requestBody =
        operation.requestBody === undefined
          ? null
          : resolveInternalRefs(spec, operation.requestBody);

      const responses =
        operation.responses === undefined
          ? {}
          : resolveInternalRefs(spec, operation.responses);

      const uniqueSlug = withUniqueSlug(slugify(`${method}-${routePath}-${title}`));
      const relativePath = `${routesDirName}/${uniqueSlug}.md`;

      routes.push({
        method: toMethodLabel(method),
        path: routePath,
        title,
        description,
        parameters: [...pathParameters, ...operationParameters],
        requestBody,
        responses,
        relativePath,
      });
    }
  }

  routes.sort(
    (a, b) =>
      a.path.localeCompare(b.path) || a.method.localeCompare(b.method),
  );

  return {
    metadata: {
      title,
      version,
      description,
      servers,
    },
    routes,
  };
};
