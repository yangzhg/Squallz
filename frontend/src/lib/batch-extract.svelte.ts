import type { JobSpec } from "./ipc";
import { desktopDirname, desktopPathKey, type DesktopPathPlatform } from "./desktop-path";
import type { ExtractPolicyChange } from "./extract-options-draft.svelte";

type BatchJob = Extract<JobSpec, { kind: "batch_extract" }>;
type BatchExtractItemDraft = Readonly<Omit<BatchJob["items"][number], "password">> & { readonly displayPath: string };
export type BatchExtractDraftState = Readonly<Omit<BatchJob, "kind" | "items">> & {
  readonly items: readonly BatchExtractItemDraft[];
};
type BatchExtractContext = {
  fallbackPaths: readonly string[];
  archive: { source: string; path: string; encoding_override?: string | null } | null;
  defaultDirectory: string | null;
  platform: DesktopPathPlatform;
};
export type BatchExtractEdit =
  | ExtractPolicyChange
  | { kind: "smart"; value: boolean }
  | { kind: "destination"; index: number; value: string }
  | { kind: "remove"; index: number };

/** Revisioned batch edits, immutable submissions and unambiguous failed-item restoration. */
export class BatchExtractDraft {
  #draft = $state.raw<BatchExtractDraftState | null>(null);
  #revision = 0;

  constructor(private readonly context: () => BatchExtractContext) {}

  get state(): BatchExtractDraftState { return this.#draft ?? this.#withSources(); }
  get revision(): number { return this.#revision; }

  replaceSources(paths: readonly string[]): void {
    this.#commit(this.#withSources(paths));
  }

  edit(change: BatchExtractEdit, draft = this.state): void {
    if (change.kind === "destination") {
      const items = draft.items.map((item, i) => i === change.index ? { ...item, dest: change.value } : item);
      this.#commit({ ...draft, items });
    } else if (change.kind === "remove") {
      this.#commit({ ...draft, items: draft.items.filter((_, i) => i !== change.index) });
    } else this.#commit({ ...draft, [change.kind]: change.value });
  }

  acceptSelection(paths: readonly string[], index: number | null, captured: BatchExtractDraftState): number {
    // An empty native selection advances revision without materializing the fallback.
    if (!paths.length) this.#commit(this.#draft);
    else if (index !== null) this.edit({ kind: "destination", index, value: paths[0] }, captured);
    else {
      const next = this.#withSources(paths, captured);
      this.#commit(next);
      return next.items.length - captured.items.length;
    }
    return 0;
  }

  restoreTask(spec: BatchJob, failures: readonly { archive: string }[] | null, failedCount: number, displayedSpec: BatchJob): boolean {
    if (!spec.items.length || spec.items.length !== displayedSpec.items.length) return false;
    let items = spec.items.map(({ path, dest, encoding, best_effort }, index) =>
      ({ path, dest, encoding, best_effort, displayPath: displayedSpec.items[index].path }));
    if (failures) {
      if (!failedCount || failures.length !== failedCount || failures.some((f) => typeof f?.archive !== "string")) return false;
      const { platform } = this.context();
      const failed = new Set(failures.map(({ archive }) => desktopPathKey(archive, platform)));
      const matched = new Set<string>();
      items = items.filter(({ displayPath }) => {
        const key = desktopPathKey(displayPath, platform);
        if (!failed.has(key)) return false;
        matched.add(key);
        return true;
      });
      // A path-only report must match each failure to exactly one original input.
      if (matched.size !== failedCount || items.length !== failedCount) return false;
    }
    this.#commit({ overwrite: spec.overwrite, symlinks: spec.symlinks, smart: spec.smart, items });
    return true;
  }

  snapshotRun(): BatchJob {
    const draft = this.state;
    return { kind: "batch_extract", overwrite: draft.overwrite, symlinks: draft.symlinks,
      smart: draft.smart, items: draft.items.map((item) => ({
        path: item.path, dest: item.dest, encoding: item.encoding,
        best_effort: item.best_effort, password: null,
      })) };
  }

  #commit(draft: BatchExtractDraftState | null): void {
    this.#draft = draft;
    this.#revision += 1;
  }

  #withSources(paths?: readonly string[], draft: BatchExtractDraftState = {
    overwrite: "ask", symlinks: "preserve", smart: true, items: [],
  }): BatchExtractDraftState {
    const { archive, platform, defaultDirectory, fallbackPaths } = this.context();
    const archiveKey = archive && desktopPathKey(archive.source, platform);
    const items = [...draft.items];
    const seen = new Set(items.map(({ path }) => desktopPathKey(path, platform)));
    for (const path of paths ?? fallbackPaths) {
      const key = desktopPathKey(path, platform);
      if (!path || seen.has(key)) continue;
      seen.add(key);
      const displayPath = archive?.source === path ? archive.path : path;
      items.push({ path, displayPath, dest: defaultDirectory ?? desktopDirname(displayPath, platform),
        encoding: key === archiveKey ? archive?.encoding_override ?? null : null, best_effort: false });
    }
    return { ...draft, items };
  }
}
