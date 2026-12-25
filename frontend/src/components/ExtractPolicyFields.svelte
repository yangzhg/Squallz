<script lang="ts">
  import { tFallback as tr } from "../lib/i18n.svelte";
  import { extractOverwriteLabel, extractSymlinkLabel } from "../lib/archive-option-labels";
  import type { ExtractOverwriteMode, ExtractPolicyChange, ExtractSymlinkMode } from "../lib/extract-options-draft.svelte";

  let { draft, disabled, onChange }: {
    draft: { overwrite: ExtractOverwriteMode; symlinks: ExtractSymlinkMode };
    disabled: boolean;
    onChange: (change: ExtractPolicyChange) => void;
  } = $props();
  const overwriteModes: ExtractOverwriteMode[] = ["ask", "skip", "overwrite", "rename"];
  const symlinkModes: ExtractSymlinkMode[] = ["preserve", "skip", "follow"];
</script>

<label class="operation-field">
  <span>{tr("gui.extract.conflict_policy")}</span>
  <select class="operation-input" value={draft.overwrite} {disabled}
    onchange={(event) => onChange({ kind: "overwrite", value: event.currentTarget.value as ExtractOverwriteMode })}>
    {#each overwriteModes as mode}<option value={mode}>{extractOverwriteLabel(mode)}</option>{/each}
  </select>
</label>
<label class="operation-field">
  <span>{tr("gui.extract.symlink_policy")}</span>
  <select class="operation-input" value={draft.symlinks} {disabled}
    onchange={(event) => onChange({ kind: "symlinks", value: event.currentTarget.value as ExtractSymlinkMode })}>
    {#each symlinkModes as mode}<option value={mode}>{extractSymlinkLabel(mode)}</option>{/each}
  </select>
</label>
