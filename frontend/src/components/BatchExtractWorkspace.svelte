<script lang="ts">
  import { onMount } from "svelte";
  import type { BatchWorkspaceSurface } from "./ToolsWorkspace.svelte";
  import { basename } from "../lib/format";
  import { interpolate } from "../lib/i18n.svelte";
  import type { BatchExtractEdit } from "../lib/batch-extract.svelte";
  import ArchiveReturnStrip from "./ArchiveReturnStrip.svelte";
  import ExtractPolicyFields from "./ExtractPolicyFields.svelte";
  import Icon from "./Icon.svelte";

  let { surface }: { surface: BatchWorkspaceSurface } = $props();
  const tr = $derived(surface.tr);
  const batch = $derived(surface.mode === "batch");
  const draft = $derived(batch ? surface.session.batch.state : surface.session.nested);
  const locked = $derived(surface.session.locked(surface.mode));
  const rows = $derived(!draft ? [] : "items" in draft ? draft.items
    : [{ ...draft, displayPath: `${draft.outerDisplayPath} › ${draft.entry_path}` }]);

  function edit(change: Exclude<BatchExtractEdit, { kind: "remove" }>): void {
    if (batch) surface.session.editBatch(change);
    else surface.session.editNested(change.kind === "destination" ? { dest: change.value } : { [change.kind]: change.value });
  }
  onMount(() => surface.onReady());
</script>

<div class="operation-workspace" class:classic-operation-workspace={surface.variant === "classic"}>
  {#if surface.archiveReturn.visible}
    <ArchiveReturnStrip {...surface.archiveReturn} />
  {/if}
  <header class="operation-workspace-header">
    <div>
      <h1 id="batch-workspace-heading" tabindex="-1">{surface.title}</h1>
      <p>{batch ? interpolate(tr("gui.batch.archive_count"), { count: rows.length.toLocaleString() })
        : tr("gui.nested_extract.scope")}</p>
    </div>
    <div class="operation-workspace-actions">
      {#if batch || !draft}
        <button class="secondary-lite" disabled={locked} onclick={() => batch ? void surface.session.choose("batch") : surface.onBrowse()}>
          <Icon name="folder-open" size={16} />{batch ? tr("gui.batch.add_archives") : tr("gui.archive.back_to_current")}
        </button>
      {/if}
      <button class="primary" disabled={locked || rows.length === 0} onclick={() => void surface.session.start(surface.mode)}>
        <Icon name="archive" size={16} />{surface.session.submitting(surface.mode)
          ? tr("gui.task_center.submitting") : batch ? tr("gui.batch.start_batch") : tr("gui.extract.start")}
      </button>
    </div>
  </header>
  <div class="operation-workspace-body">
  {#if !draft || rows.length === 0}
    <div class="operation-empty-state">
      <Icon name="archive" size={32} />
      <strong>{batch ? tr("gui.batch.no_archives_queued") : tr("gui.nested_extract.empty")}</strong>
      <p>{batch ? tr("gui.batch.empty_hint") : tr("gui.nested_extract.empty_hint")}</p>
    </div>
  {:else}
    <div class="operation-policy-controls">
      <label class="operation-toggle">
        <input type="checkbox" checked={draft.smart} disabled={locked}
          onchange={(event) => edit({ kind: "smart", value: event.currentTarget.checked })} />
        <span>{tr("gui.batch.mode_smart")}</span>
      </label>
      <ExtractPolicyFields {draft} disabled={locked} onChange={edit} />
    </div>
    <p class="operation-workspace-hint" id="batch-destination-hint">
      {draft.smart ? tr("gui.extract.smart_tip") : tr("gui.batch.direct_destination_hint")}
    </p>
    <ol class="operation-list">
      {#each rows as row, index (`${index}:${row.displayPath}`)}
        {@const source = "entry_path" in row ? row.entry_path : row.displayPath}
        {@const name = basename(source)}
        {@const invalid = !row.dest.trim()}
        <li class="operation-card">
          <div class="operation-card-header">
            <div class="operation-identity">
              <strong>{name}</strong>
              <span>{surface.format(source)} · {interpolate(batch ? tr("gui.batch.encoding") : tr("gui.nested_extract.outer_encoding"),
                { encoding: row.encoding ?? tr("gui.extract.encoding.auto") })}</span>
              {#if row.best_effort && batch}<span>{tr("gui.batch.best_effort")}</span>{/if}
            </div>
            {#if batch}
              <button class="secondary-lite" id={`batch-remove-${index}`} disabled={locked}
                aria-label={interpolate(tr("gui.batch.remove_archive"), { name })} onclick={() => surface.onRemove(index)}>
                <Icon name="x" size={16} />{tr("gui.batch.remove")}
              </button>
            {/if}
          </div>
          <p class="operation-path">{row.displayPath}</p>
          <label class="operation-destination-field" for={`batch-destination-${index}`}>
            {tr(draft.smart ? "gui.extract.smart_base" : "gui.extract.final_destination")}
          </label>
          <div class="operation-control">
            <input class="operation-input" id={`batch-destination-${index}`} value={row.dest}
              aria-label={interpolate(tr("gui.batch.destination_for"), { name })}
              aria-invalid={invalid} aria-describedby={invalid ? `batch-error-${index}` : "batch-destination-hint"} disabled={locked}
              oninput={(event) => edit({ kind: "destination", index, value: event.currentTarget.value })} />
            <button class="secondary-lite" disabled={locked} onclick={() => void surface.session.choose(surface.mode, index)}
              aria-label={interpolate(tr("gui.batch.browse_destination_for"), { name })}>
              <Icon name="folder" size={16} />{tr("gui.compress.browse")}
            </button>
          </div>
          {#if invalid}
            <p id={`batch-error-${index}`} class="operation-workspace-hint extract-warning" role="alert">
              {batch ? tr("gui.batch.destination_required") : tr("gui.nested_extract.destination_required")}
            </p>
          {/if}
          {#if !batch}
            <label class="operation-toggle">
              <input type="checkbox" checked={row.best_effort} disabled={locked}
                onchange={(event) => surface.session.editNested({ best_effort: event.currentTarget.checked })} />
              <span>{tr("gui.nested_extract.best_effort")}</span>
            </label>
          {/if}
        </li>
      {/each}
    </ol>
    <p class="operation-workspace-hint">{batch ? tr("gui.batch.execution_hint") : tr("gui.nested_extract.execution_hint")}</p>
  {/if}
  </div>
</div>
