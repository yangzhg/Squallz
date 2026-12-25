<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AppAction } from "../lib/app-actions";
  import type { ArchiveBrowserActions, ArchiveBrowserView, ArchivePreviewActions, ArchivePreviewView, BrowserEntry } from "../lib/archive-browser";
  import ArchiveToolbar, { type ArchiveToolbarState } from "./ArchiveToolbar.svelte";
  import Icon from "./Icon.svelte";
  import ArchiveEntryLabel from "./ArchiveEntryLabel.svelte";
  import ArchiveSortHeading from "./ArchiveSortHeading.svelte";
  import ArchiveEntryPreview from "./ArchiveEntryPreview.svelte";
  import ArchiveStructureWarning from "./ArchiveStructureWarning.svelte";
  import ArchiveBrowseRecovery from "./ArchiveBrowseRecovery.svelte";
  import ArchiveEditingStatus from "./ArchiveEditingStatus.svelte";
  import MoveConflictReview from "./MoveConflictReview.svelte";
  import { cssVariables } from "../lib/css-variables";
  import { archiveTabStopPath } from "../lib/archive-keyboard";

  type Layout = { variant: "classic"; preview: ArchivePreviewView }
    | { variant: "modern"; toolbar: ArchiveToolbarState };

  let {
    view, tr, navigation, previewActions, onAction, onOpenRoot, onOpenRecovery, onRepairEncoding,
    onRetryBrowse, onRetryFormats, onCancelMoveConflict, onSubmitMoveReadyOnly, onSubmitMoveKeepBoth,
    mountBrowseViewport, onSort, onSelectEntry, onActivateEntry, onOpenResultFolder, onEntryKeydown,
    onOpenEntryContext, onToggleEntrySelection, onToggleAllEntries, onClearSelection, onPreviewEntry,
  }: ArchiveBrowserActions & {
    view: ArchiveBrowserView & Layout & {
      title: string;
      format: string;
      summary: string;
      encodingWarning: string | null;
      filterStatus: string;
      emptyLabel: string;
    };
    navigation?: Snippet;
    previewActions: ArchivePreviewActions;
    onAction: (action: AppAction) => void;
    onRepairEncoding: () => void;
    onClearSelection: () => void;
  } = $props();

  const classic = $derived(view.variant === "classic");
  const hasSelection = $derived(view.selection.count > 0);
  let table: HTMLDivElement | undefined = $state();
  let focusedPath = $state<string | null>(null);
  let detailsVisible = $state(false);
  const tableId = $props.id();
  const tabStopPath = $derived(archiveTabStopPath(view.rows, focusedPath));

  $effect(() => {
    if ((!detailsVisible || view.totalRows === 0) && table) table.scrollLeft = 0;
  });

  function entryIcon(entry: BrowserEntry) {
    if (entry.type === "locked") return "lock";
    const kind = entry.source?.entry_type;
    if (kind === "symlink" || kind === "hardlink") return "link";
    if (entry.type === "folder") return "folder";
    return entry.type === "warning" ? "alert-triangle" : "file";
  }
</script>

{#snippet feedback()}
  {#if view.editingStatus}
    <ArchiveEditingStatus state={view.editingStatus} onRetry={onRetryFormats} />
  {/if}

  {#if view.conflict}
    <MoveConflictReview {classic} review={view.conflict} {tr} onCancel={onCancelMoveConflict} onReadyOnly={onSubmitMoveReadyOnly} onKeepBoth={onSubmitMoveKeepBoth} />
  {/if}

  {#if view.structureWarning}
    <ArchiveStructureWarning
      message={view.structureWarning}
      actionLabel={tr("gui.archive.open_zip_repair")}
      onRepair={onOpenRecovery}
    />
  {/if}

  {#if view.encodingWarning}
    <div class="warning-ribbon">
      <Icon name="alert-triangle" size={17} />
      <span>{view.encodingWarning}</span>
      <button onclick={onRepairEncoding}>{tr("gui.encoding.repair_with_gbk")}</button>
    </div>
  {/if}
  <ArchiveBrowseRecovery state={view.recovery} retryLabel={tr("gui.error.retry")} onRetry={onRetryBrowse} />
{/snippet}

{#snippet status()}
  <div class="archive-list-status" role="status" aria-live="polite">
    {#if view.filterStatus && (!classic || view.rowsPending)}
      <span>{view.filterStatus}</span>
    {/if}
    {#if hasSelection}
      <button class="selection-clear" disabled={view.selection.disabled} title={tr("gui.selection.clear")}
        aria-label={`${tr("gui.selection.clear")} · ${view.selectedSummary}`} onclick={onClearSelection}>
        {view.selectedSummary}<Icon name="x-circle" size={14} />
      </button>
    {/if}
  </div>
{/snippet}

{#if view.variant === "classic"}
  <div class="classic-body">
    <aside class="classic-tree" aria-label={tr("gui.aria.archive_folders")}>
      <button type="button" class="classic-tree-item active" title={tr("gui.nav.root")}
        onclick={onOpenRoot}><Icon name="archive" size={15} />{view.title}</button>
      <div class="tree-note">
        <strong>{tr("gui.archive.format")}</strong>
        <span>{view.format} · {view.summary}</span>
      </div>
      <ArchiveEntryPreview view={view.preview} {tr} classic actions={previewActions} />
    </aside>
    <section class="classic-table-wrap">
      <div class="classic-table-header">
        {@render feedback()}
        <div class="classic-workbench-strip">
          {#if hasSelection || view.rowsPending}
            {@render status()}
          {:else}
            <small title={tr("gui.selection.range_hint")}>{tr("gui.list.classic_keyboard_hint")}</small>
          {/if}
          <button type="button" class="classic-columns-toggle" aria-expanded={detailsVisible}
            aria-controls={tableId} onclick={() => detailsVisible = !detailsVisible}>
            {tr(detailsVisible ? "gui.list.hide_detail_columns" : "gui.list.show_detail_columns")}
          </button>
        </div>
      </div>
      {@render entries()}
    </section>
  </div>
{:else}
  <div class="archive-top">
    <ArchiveToolbar state={view.toolbar} title={view.title} format={view.format} summary={view.summary}
      {tr} selected={view.selection.count} {onAction} {onOpenRecovery} onOpenNestedPreview={previewActions.onOpenNestedPreview}
      onExtractNestedPreview={previewActions.onExtractNestedPreview} />
    {@render feedback()}
  </div>
  <div class="modern-list" data-total-rows={view.totalRows}>
    <div class="archive-list-navigation">
      {@render navigation?.()}
      {@render status()}
    </div>
    {@render entries()}
  </div>
{/if}

{#snippet entries()}
  <div
    class={classic ? "classic-table" : "modern-table"} class:with-details={detailsVisible}
    id={tableId} bind:this={table} data-total-rows={view.totalRows}
    aria-colcount={detailsVisible ? 8 : 4}
    role="table"
    aria-label={tr("gui.table.archive")}
    aria-busy={view.rowsPending}
    aria-rowcount={Math.max(view.totalRows + 1, 2)}
    aria-keyshortcuts="Meta+A Control+A"
  >
    <div class={classic ? "classic-head" : "list-head"} role="row" aria-rowindex="1">
      <ArchiveSortHeading column="name" label={tr("gui.table.name")} sort={view.sort} {onSort}>
        <button
          type="button"
          class="row-select-toggle"
          class:checked={view.selection.checked}
          class:mixed={view.selection.mixed}
          role="checkbox"
          aria-checked={view.selection.mixed ? "mixed" : view.selection.checked}
          aria-label={view.selection.label}
          title={view.selection.label}
          disabled={view.selection.disabled}
          onclick={onToggleAllEntries}
        ></button>
      </ArchiveSortHeading>
      <ArchiveSortHeading column="size" label={tr("gui.table.size")} sort={view.sort} {onSort} />
      <span role="columnheader">{tr("gui.table.packed")}</span>
      <ArchiveSortHeading column="modified" label={tr("gui.table.modified")} sort={view.sort} {onSort} />
      {#if detailsVisible}
        <span role="columnheader">{tr("gui.table.ratio")}</span>
        <span role="columnheader">{tr("gui.table.crc")}</span>
        <span role="columnheader">{tr("gui.table.filename_encoding")}</span>
        <span role="columnheader">{tr("gui.table.attr")}</span>
      {/if}
    </div>
    <div
      class="virtual-scroll {view.variant}-virtual-scroll"
      role="rowgroup"
      data-virtual-list={view.variant}
      use:mountBrowseViewport
    >
      <div class="virtual-pad" use:cssVariables={{ "--virtual-pad-height": `${view.paddingTop}px` }}></div>
      {#each view.rows as entry, index (view.startIndex + index)}
        {#if entry}
          {@const selectLabel = view.selection.busyLabel || entry.selectionLabel}
          {@const previewLabel = view.selection.busyLabel || entry.previewActionLabel}
          <div
            class="{view.variant}-row"
            class:selected={entry.selected}
            class:previewing={entry.previewing}
            role="row"
            aria-rowindex={(entry.virtualIndex ?? 0) + 2}
            aria-selected={entry.selected}
            tabindex={entry.source?.path === tabStopPath ? 0 : -1}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home End PageUp PageDown Shift+ArrowUp Shift+ArrowDown Shift+Space Space Enter Backspace Meta+ArrowUp Alt+ArrowUp E"
            data-row-index={entry.virtualIndex ?? ""}
            onfocusin={() => focusedPath = entry.source?.path ?? null}
            onclick={(event) => onSelectEntry(entry, event)}
            ondblclick={(event) => {
              if (event.target instanceof Element && event.target.closest("button, input")) return;
              event.preventDefault();
              onActivateEntry(entry);
            }}
            onkeydown={(event) => onEntryKeydown(event, entry)}
            oncontextmenu={(event) => onOpenEntryContext(event, entry)}
          >
            <div class={classic ? "table-name" : "file-name"} role="cell">
              <button
                type="button"
                class="row-select-toggle"
                tabindex="-1"
                class:checked={entry.selected}
                role="checkbox"
                aria-checked={entry.selected}
                aria-label={selectLabel}
                title={selectLabel}
                disabled={!entry.source || view.selection.busy}
                onclick={(event) => {
                  event.stopPropagation();
                  onToggleEntrySelection(entry, event);
                }}
              ></button>
              <span
                class="file-badge" class:compact={classic}
                class:type-folder={entry.type === "folder"}
                class:type-locked={entry.type === "locked"}
                class:type-warning={entry.type === "warning"}
                role="img"
                aria-label={entry.attr}
                title={entry.attr}
              >
                <Icon name={entryIcon(entry)} size={14} />
              </span>
              <ArchiveEntryLabel {entry} {tr} {onOpenResultFolder}
                tabStop={entry.source?.path === tabStopPath} disabled={view.selection.busy} />
              {#if entry.source}
                <button
                  class="row-preview-button" class:compact={classic}
                  tabindex="-1"
                  disabled={view.selection.busy}
                  aria-busy={entry.previewBusy}
                  title={previewLabel}
                  aria-label={`${previewLabel} ${entry.name}`}
                  onclick={(event) => {
                    event.stopPropagation();
                    onPreviewEntry(entry);
                  }}
                ><Icon name={entry.previewActionIcon} size={classic ? 12 : 13} /></button>
              {/if}
            </div>
            <span role="cell">{entry.size}</span>
            <span role="cell">{entry.packed}</span>
            <span role="cell">{entry.modified}</span>
            {#if detailsVisible}
              <span role="cell">{entry.ratio}</span>
              <span role="cell">{entry.crc}</span>
              <span role="cell">{entry.encoding}</span>
              <span role="cell" title={entry.attr}>{entry.attr}</span>
            {/if}
          </div>
        {:else}
          <div class="archive-row-placeholder {view.variant}-row-placeholder" class:pending={view.rowsPending} aria-hidden="true"></div>
        {/if}
      {/each}
      {#if view.totalRows === 0}
        <div class="{view.variant}-row empty-row" role="row" aria-rowindex="2">
          <div role="cell" aria-colspan={detailsVisible ? 8 : 4}>{view.emptyLabel}</div>
        </div>
      {/if}
      <div class="virtual-pad" use:cssVariables={{ "--virtual-pad-height": `${view.paddingBottom}px` }}></div>
    </div>
  </div>
{/snippet}
