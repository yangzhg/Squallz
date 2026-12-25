<script lang="ts">
  import { tick } from "svelte";
  import Icon from "./Icon.svelte";
  import { desktopBasename, desktopDirname, sameDesktopPath, type DesktopPathPlatform } from "../lib/desktop-path";
  import { tFallback as tr } from "../lib/i18n.svelte";
  import type { ArchiveInfo } from "../lib/ipc";

  let { compact = false, paths, current, platform, canOpen, opening, onOpen, onReopen, onReturn, onForget, onClear }: {
    compact?: boolean;
    paths: string[];
    current: ArchiveInfo | null;
    platform: DesktopPathPlatform;
    canOpen: boolean;
    opening: boolean;
    onOpen: () => void;
    onReopen: (path: string) => void;
    onReturn: () => void;
    onForget: (path: string) => void;
    onClear: () => Promise<void>;
  } = $props();

  const otherPaths = $derived.by(() => {
    const activePath = current?.path;
    return activePath ? paths.filter(path => !sameDesktopPath(path, activePath, platform)) : paths;
  });
  const currentRemembered = $derived(paths.length !== otherPaths.length);

  let workspace = $state<HTMLElement>();
  async function editHistory(button: HTMLButtonElement, path?: string) {
    const home = workspace?.closest(".archive-home");
    const index = path ? otherPaths.indexOf(path) : 0;
    if (path) onForget(path);
    else await onClear();
    await tick();
    // The invoking button can disappear, including the whole list on the start screen.
    if (document.activeElement !== document.body || button.isConnected) return;
    const files = workspace?.querySelectorAll<HTMLButtonElement>(".recent-files .recent-file");
    const next = files?.[Math.min(index, files.length - 1)]
      ?? workspace?.querySelector<HTMLButtonElement>(".current-file")
      ?? workspace?.querySelector<HTMLButtonElement>(".primary-lite")
      ?? home?.querySelector<HTMLButtonElement>(".archive-start-actions .primary");
    next?.focus();
  }
</script>

{#snippet archiveRow(path: string, name: string, active: boolean)}
  <button
    type="button"
    class="recent-file"
    class:current-file={active}
    title={path}
    disabled={!canOpen}
    onclick={() => active ? onReturn() : onReopen(path)}
  >
    <span class="recent-file-mark"><Icon name="archive" size={20} /></span>
    <span class="recent-file-copy"><strong>{name}</strong><small>{desktopDirname(path, platform)}</small></span>
    <span class="recent-file-action">{active ? tr("gui.archive.back_to_current") : tr("gui.recent.reopen")}<Icon name="chevron-right" size={16} /></span>
  </button>
  {#if !active || currentRemembered}
    <button
      type="button"
      class="recent-forget"
      disabled={!canOpen}
      aria-label={tr("gui.recent.remove", { path })}
      title={tr("gui.recent.remove", { path: name })}
      onclick={(event) => void editHistory(event.currentTarget, path)}
    ><Icon name="x" size={16} /></button>
  {/if}
{/snippet}

{#snippet clearButton()}
  <button type="button" class="recent-clear" disabled={!canOpen} onclick={(event) => void editHistory(event.currentTarget)}>
    {tr("gui.recent.clear")}
  </button>
{/snippet}

{#if !compact || otherPaths.length}
  <section bind:this={workspace} class="recent-workspace" class:recent-compact={compact}>
    <header class="recent-heading">
      {#if compact}
        <h2><Icon name="history" size={17} />{tr("gui.empty.recent")}</h2>
        {@render clearButton()}
      {:else}
        <h1>{tr("gui.recent.title")}</h1>
        {#if current || otherPaths.length}
          <button type="button" class="primary-lite" disabled={!canOpen} aria-busy={opening} onclick={onOpen}>
            <Icon name="folder-open" size={16} />{tr(opening ? "gui.toolbar.opening" : "gui.archive.open_dialog_title")}
          </button>
        {/if}
      {/if}
    </header>
    {#if current}
      <section class="recent-section">
        <h2>{tr("gui.recent.current_title")}</h2>
        <div class="recent-current">{@render archiveRow(current.path, current.name, true)}</div>
      </section>
    {/if}
    {#if otherPaths.length}
      <section class="recent-section">
        {#if current}<h2>{tr("gui.recent.list_title")}</h2>{/if}
        <ul class="recent-files">
          {#each otherPaths as path (path)}
            <li>{@render archiveRow(path, desktopBasename(path, platform), false)}</li>
          {/each}
        </ul>
      </section>
    {:else if !current}
      <div class="recent-empty">
        <span class="recent-empty-mark"><Icon name="folder-open" size={32} /></span>
        <h2>{tr("gui.recent.none")}</h2>
        <p>{tr("gui.recent.open_to_start")}</p>
        <button type="button" class="primary-lite" disabled={!canOpen} aria-busy={opening} onclick={onOpen}>
          <Icon name="folder-open" size={16} />{tr(opening ? "gui.toolbar.opening" : "gui.archive.open_dialog_title")}
        </button>
      </div>
    {/if}
    {#if !compact}
      <footer class="recent-footer">
        <p class="recent-privacy"><Icon name="lock" size={14} />{tr("gui.recent.privacy_body")}</p>
        {#if paths.length}{@render clearButton()}{/if}
      </footer>
    {/if}
  </section>
{/if}
