<script lang="ts">
  import AppIcon from "./AppIcon.svelte";
  import Icon from "./Icon.svelte";
  import workspaceArt from "../assets/archive-workspace.webp";

  let {
    variant,
    eyebrow,
    title,
    body,
    openLabel,
    createLabel,
    extractLabel,
    openBusy = false,
    canOpen,
    canExtract,
    canCreate,
    onOpen,
    onCreate,
    onExtract,
  }: {
    variant: "modern" | "classic";
    eyebrow?: string;
    title: string;
    body: string;
    openLabel: string;
    createLabel: string;
    extractLabel: string;
    openBusy?: boolean;
    canOpen: boolean;
    canExtract: boolean;
    canCreate: boolean;
    onOpen: () => void;
    onCreate: () => void;
    onExtract: () => void;
  } = $props();

  const componentId = $props.id();
  const headingId = `${componentId}-archive-start-title`;
</script>

<section class={`archive-start-state variant-${variant}`} aria-labelledby={headingId}>
  <div class="archive-start-mark" aria-hidden="true">
    {#if variant === "modern"}
      <img class="archive-start-art" src={workspaceArt} alt="" draggable="false" />
    {:else}
      <AppIcon class="archive-start-icon" />
    {/if}
  </div>
  <div class="archive-start-copy">
    {#if eyebrow}<span class="eyebrow">{eyebrow}</span>{/if}
    <h1 id={headingId}>{title}</h1>
    <p>{body}</p>
    <div class="archive-start-actions">
      <button type="button" class="primary" aria-busy={openBusy} disabled={!canOpen} onclick={onOpen}>
        <Icon name="folder-open" />{openLabel}
      </button>
      <button type="button" disabled={!canExtract} onclick={onExtract}>
        <Icon name="archive" />{extractLabel}
      </button>
      <button type="button" disabled={!canCreate} onclick={onCreate}>
        <Icon name="file-plus" />{createLabel}
      </button>
    </div>
  </div>
</section>
