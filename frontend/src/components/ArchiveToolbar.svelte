<script lang="ts" module>
  import type { AppAction, AppActionAvailability } from "../lib/app-actions";

  export interface ArchiveToolbarState {
    enabled: AppActionAvailability;
    reasons: Partial<Record<AppAction, string>>;
    previewLabel: string;
    previewIcon: string;
    nestedPreview: boolean;
  }
</script>

<script lang="ts">
  import { on } from "svelte/events";
  import Icon from "./Icon.svelte";

  let { state: toolbar, title, format, summary, selected, tr, onAction, onOpenRecovery, onOpenNestedPreview, onExtractNestedPreview }: {
    state: ArchiveToolbarState;
    title: string;
    format: string;
    summary: string;
    selected: number;
    tr: (key: string) => string;
    onAction: (action: AppAction) => void;
    onOpenRecovery: () => void;
    onOpenNestedPreview: () => void;
    onExtractNestedPreview: () => void;
  } = $props();

  let expanded = $state(false);
  let trigger: HTMLButtonElement;
  const extract = $derived(selected ? "extract_selection" : "extract_all");
  const groupId = $props.id();

  function closeTools(action?: () => void) {
    expanded = false;
    trigger.focus({ preventScroll: true });
    action?.();
  }

  function dismissOnEscape(node: HTMLElement) {
    const destroy = on(node, "keydown", (event) => {
      if (event.key !== "Escape" || !expanded) return;
      event.preventDefault();
      event.stopPropagation();
      closeTools();
    });
    return { destroy };
  }
</script>

{#snippet tool(action: AppAction, icon: string, label: string)}
  {@const reason = toolbar.reasons[action]}
  <button disabled={!toolbar.enabled[action]} title={reason} aria-label={reason ? `${label} · ${reason}` : label}
    onclick={() => closeTools(() => onAction(action))}><Icon name={icon} size={15} />{label}</button>
{/snippet}

<div class="archive-hero" use:dismissOnEscape>
  <div class="archive-heading">
    <span class="archive-format-mark" aria-hidden="true">{format}</span>
    <div class="archive-summary">
      <h1 title={title}>{title}</h1>
      <p>{summary}</p>
    </div>
  </div>
  <div class="summary-actions">
    <button class="primary large" disabled={!toolbar.enabled[extract]}
      title={toolbar.reasons[extract]} onclick={() => onAction(extract)}>
      <Icon name="archive" size={17} />{selected
        ? tr("gui.action.extract_selected_count").replace("{count}", selected.toLocaleString())
        : tr("gui.action.extract_all_to")}
    </button>
    {#if selected}
      <button class="ghost large" disabled={!toolbar.enabled.extract_all}
        title={toolbar.reasons.extract_all} onclick={() => onAction("extract_all")}>
        <Icon name="archive" size={17} />{tr("gui.action.extract_all_to")}
      </button>
    {/if}
    <button class="ghost large" disabled={!toolbar.enabled.test_archive}
      title={toolbar.reasons.test_archive} onclick={() => onAction("test_archive")}>
      <Icon name="check-circle" size={17} />{tr("gui.action.test_archive")}
    </button>
    <button class="ghost large" bind:this={trigger} aria-expanded={expanded} aria-controls={expanded ? groupId : undefined}
      onclick={() => {
        trigger.focus({ preventScroll: true });
        expanded = !expanded;
      }}>
      {tr("gui.archive.more_actions")}<Icon name={expanded ? "chevron-up" : "chevron-down"} size={14} />
    </button>
  </div>
  {#if expanded}
    <div class="archive-tool-groups" id={groupId}>
      <section>
        <h2>{tr("gui.inspector.archive")}</h2>
        <div class="archive-tool-actions">
          {@render tool("add_files", "file", tr("gui.action.add_files"))}
          {@render tool("new_folder", "folder-open", tr("gui.action.new_folder"))}
          {@render tool("convert_archive", "repeat", tr("gui.action.convert"))}
          {@render tool("archive_info", "info", tr("gui.archive.info"))}
          <button onclick={() => closeTools(onOpenRecovery)}><Icon name="shield-alert" size={15} />{tr("gui.recovery.open_recovery")}</button>
        </div>
      </section>
      <section>
        <h2>{tr("gui.context.selection_actions")}</h2>
        {#if selected || toolbar.nestedPreview}
          <div class="archive-tool-actions">
            {@render tool("preview_entry", toolbar.previewIcon, toolbar.previewLabel)}
            {@render tool("rename_entry", "repeat", tr("gui.action.rename_selected"))}
            {@render tool("move_entries", "repeat", tr("gui.action.move_selected"))}
            {@render tool("delete_entries", "x-circle", tr("gui.action.delete_selected"))}
            {@render tool("copy_entries", "external-link", tr("gui.action.copy_out"))}
            {#if toolbar.nestedPreview}
              <button onclick={() => closeTools(onOpenNestedPreview)}><Icon name="folder-open" size={15} />{tr("gui.action.open_nested")}</button>
              <button onclick={() => closeTools(onExtractNestedPreview)}><Icon name="archive" size={15} />{tr("gui.action.extract_nested")}</button>
            {/if}
          </div>
        {:else}
          <p>{tr("gui.selection.select_entries_hint")}</p>
        {/if}
        <p>{tr("gui.selection.range_hint")}</p>
        <p>{tr("gui.preview.keyboard_hint")}</p>
      </section>
    </div>
  {/if}
</div>
