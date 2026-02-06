export type HttpMethod =
  | "get"
  | "put"
  | "post"
  | "delete"
  | "options"
  | "head"
  | "patch"
  | "trace";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { readonly [key: string]: JsonValue }
  | ReadonlyArray<JsonValue>;

export interface GenerateOpenApiMarkdownOptions {
  readonly source: string;
  readonly outputDir: string;
  readonly indexFileName?: string;
  readonly routesDirName?: string;
}

export interface RouteOperationDoc {
  readonly method: Uppercase<HttpMethod>;
  readonly path: string;
  readonly title: string;
  readonly description?: string;
  readonly parameters: ReadonlyArray<unknown>;
  readonly requestBody: unknown | null;
  readonly responses: unknown;
  readonly relativePath: string;
}

export interface OpenApiMetadata {
  readonly title: string;
  readonly version?: string;
  readonly description?: string;
  readonly servers: ReadonlyArray<{
    readonly url: string;
    readonly description?: string;
  }>;
}

export interface BuildDocsModel {
  readonly metadata: OpenApiMetadata;
  readonly routes: ReadonlyArray<RouteOperationDoc>;
}

export interface GenerateOpenApiMarkdownResult {
  readonly outputDir: string;
  readonly indexPath: string;
  readonly routeCount: number;
  readonly routes: ReadonlyArray<RouteOperationDoc>;
}

export interface GenerateOpenApiSkillOptions {
  readonly source: string;
  readonly outputDir: string;
  readonly skillName: string;
  readonly skillDescription: string;
  readonly routesDirName?: string;
}

export interface GenerateOpenApiSkillResult {
  readonly outputDir: string;
  readonly skillPath: string;
  readonly routeCount: number;
  readonly routes: ReadonlyArray<RouteOperationDoc>;
}
