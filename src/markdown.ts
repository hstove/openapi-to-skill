import type { BuildDocsModel, RouteOperationDoc } from "./types";

const toJsonBlock = (value: unknown): string => {
  const serialized = JSON.stringify(value, null, 2);
  return `\`\`\`json\n${serialized}\n\`\`\``;
};

const compactText = (value?: string): string =>
  value ? value.replace(/\s+/g, " ").trim() : "";

const escapeTableValue = (value: string): string =>
  value.replace(/\|/g, "\\|");

export const renderIndexMarkdown = (model: BuildDocsModel): string => {
  const lines: Array<string> = [
    `# ${model.metadata.title}`,
    "",
    "Chunked OpenAPI route documentation for LLM-friendly discovery.",
  ];

  if (model.metadata.version) {
    lines.push("", `Version: \`${model.metadata.version}\``);
  }

  if (model.metadata.description) {
    lines.push("", model.metadata.description);
  }

  lines.push("", "## Base URLs");
  if (model.metadata.servers.length === 0) {
    lines.push("No base URLs are declared in the specification.");
  } else {
    for (const server of model.metadata.servers) {
      const description = compactText(server.description);
      lines.push(
        description
          ? `- \`${server.url}\` - ${description}`
          : `- \`${server.url}\``,
      );
    }
  }

  lines.push("", "## Routes");
  if (model.routes.length === 0) {
    lines.push("No routes with titles were found in this specification.");
    return lines.join("\n");
  }

  lines.push(
    "| Path | Title | Description | Details |",
    "| --- | --- | --- | --- |",
  );

  for (const route of model.routes) {
    const path = escapeTableValue(`\`${route.method} ${route.path}\``);
    const title = escapeTableValue(route.title);
    const description = escapeTableValue(compactText(route.description));
    const details = `[Open](${route.relativePath})`;
    lines.push(`| ${path} | ${title} | ${description} | ${details} |`);
  }

  return lines.join("\n");
};

export const renderRouteMarkdown = (route: RouteOperationDoc): string => {
  const lines: Array<string> = [
    `# ${route.method} ${route.path}`,
    "",
    `## ${route.title}`,
  ];

  if (route.description) {
    lines.push("", route.description);
  }

  lines.push("", "## Input Schema", "", "### Parameters");
  if (route.parameters.length === 0) {
    lines.push("No parameters.");
  } else {
    lines.push(toJsonBlock(route.parameters));
  }

  lines.push("", "### Request Body");
  if (route.requestBody === null) {
    lines.push("No request body.");
  } else {
    lines.push(toJsonBlock(route.requestBody));
  }

  lines.push("", "## Output Schema", "", "### Responses", toJsonBlock(route.responses));

  return lines.join("\n");
};

export const renderSkillMarkdown = (
  model: BuildDocsModel,
  skillName: string,
  skillDescription: string,
): string => {
  const indexMarkdown = renderIndexMarkdown(model);
  const serializedName = JSON.stringify(skillName);
  const serializedDescription = JSON.stringify(skillDescription);

  return [
    "---",
    `name: ${serializedName}`,
    `description: ${serializedDescription}`,
    "---",
    "",
    indexMarkdown,
  ].join("\n");
};
