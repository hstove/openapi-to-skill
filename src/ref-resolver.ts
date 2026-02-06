const isRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const decodePointerSegment = (segment: string): string =>
  segment.replace(/~1/g, "/").replace(/~0/g, "~");

const resolvePointer = (
  document: Record<string, unknown>,
  ref: string,
): unknown => {
  if (!ref.startsWith("#/")) {
    return undefined;
  }

  const pathSegments = ref
    .slice(2)
    .split("/")
    .map((segment) => decodePointerSegment(segment));

  let current: unknown = document;
  for (const segment of pathSegments) {
    if (!isRecord(current) && !Array.isArray(current)) {
      return undefined;
    }

    if (Array.isArray(current)) {
      const index = Number.parseInt(segment, 10);
      current = current[index];
    } else {
      current = current[segment];
    }
  }

  return current;
};

const resolveNode = (
  document: Record<string, unknown>,
  node: unknown,
  activeRefs: ReadonlySet<string>,
): unknown => {
  if (Array.isArray(node)) {
    return node.map((item) => resolveNode(document, item, activeRefs));
  }

  if (!isRecord(node)) {
    return node;
  }

  const ref = typeof node.$ref === "string" ? node.$ref : undefined;
  if (ref && ref.startsWith("#/")) {
    if (activeRefs.has(ref)) {
      return { $ref: ref };
    }

    const referenced = resolvePointer(document, ref);
    if (referenced !== undefined) {
      const nextRefs = new Set(activeRefs);
      nextRefs.add(ref);

      const resolvedReference = resolveNode(document, referenced, nextRefs);
      const siblingEntries = Object.entries(node).filter(
        ([key]) => key !== "$ref",
      );

      if (siblingEntries.length === 0) {
        return resolvedReference;
      }

      if (isRecord(resolvedReference)) {
        const siblings = Object.fromEntries(siblingEntries);
        return resolveNode(
          document,
          { ...resolvedReference, ...siblings },
          nextRefs,
        );
      }

      return resolvedReference;
    }
  }

  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [
      key,
      resolveNode(document, value, activeRefs),
    ]),
  );
};

export const resolveInternalRefs = (
  document: Record<string, unknown>,
  node: unknown,
): unknown => resolveNode(document, node, new Set<string>());
