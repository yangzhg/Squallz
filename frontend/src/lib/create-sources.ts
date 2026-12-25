import { desktopPathKey, type DesktopPathPlatform } from "./desktop-path";

export type CreateSourceKind = "file" | "folder" | "unknown";

export interface CreateSourceRoot {
  path: string;
  kind: CreateSourceKind;
}

export function mergeCreateSources(
  existing: readonly CreateSourceRoot[],
  additions: readonly CreateSourceRoot[],
  platform: DesktopPathPlatform,
): CreateSourceRoot[] {
  const merged = new Map<string, CreateSourceRoot>();
  for (const source of [...existing, ...additions]) {
    if (!source.path) continue;
    const key = desktopPathKey(source.path, platform);
    const first = merged.get(key);
    if (!first) merged.set(key, { ...source });
    else if (first.kind === "unknown") first.kind = source.kind;
  }
  return [...merged.values()];
}

export function createSourcePaths(
  sources: readonly CreateSourceRoot[],
): string[] {
  return sources.map((source) => source.path);
}
