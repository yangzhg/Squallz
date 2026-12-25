<script lang="ts" module>
  export type CreateWorkspaceVariant = "modern" | "classic";
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import type { CreateSession } from "../lib/create-session.svelte";
  import ArchivePresetPicker from "./ArchivePresetPicker.svelte";
  import CreateContentPolicyOptions from "./CreateContentPolicyOptions.svelte";
  import CreateOutputOptions from "./CreateOutputOptions.svelte";
  import CreatePlanReview from "./CreatePlanReview.svelte";
  import CreatePreflightStatus from "./CreatePreflightStatus.svelte";
  import CreateProtectionOptions from "./CreateProtectionOptions.svelte";
  import CreateSetupSummary from "./CreateSetupSummary.svelte";
  import CreateSourceList from "./CreateSourceList.svelte";
  import CreateSfxOptions from "./CreateSfxOptions.svelte";
  import Icon from "./Icon.svelte";

  let { variant, session }: { variant: CreateWorkspaceVariant; session: CreateSession } = $props();
  let classic = $derived(variant === "classic");
  let surface = $derived(session.view.surface(variant));
  let reviewReason = $derived(session.configurationPending
    ? session.view.configurationPendingMessage()
    : session.view.sourcesLockedReason());
  onMount(() => surface.onReady?.());
</script>

{#snippet choices(items: typeof surface.formats, label: string, modernClass: string)}
  <div class={classic ? "classic-segments" : modernClass} role="group" aria-label={label}>
    {#each items as item (item.id)}
      <button
        type="button"
        class:active={classic && item.selected}
        class:selected={!classic && item.selected}
        aria-pressed={item.selected}
        disabled={item.disabled}
        title={item.title}
        aria-label={item.ariaLabel}
        onclick={item.onSelect}
      >{item.label}</button>
    {/each}
  </div>
{/snippet}

{#snippet payloadOptions()}
  {#if surface.sqzPayload}
    <div class={classic ? "classic-label" : "field-label"}>{surface.sqzPayload.label}</div>
    {@render choices(surface.sqzPayload.options, surface.sqzPayload.label, "format-segments")}
  {/if}
{/snippet}

{#snippet customLevel()}
  {#if surface.compression.custom}
    {@const custom = surface.compression.custom}
    {@const errorId = `custom-create-level-error-${variant}`}
    {@const control = {
      min: 1, max: 9, disabled: custom.disabled, title: custom.title,
      oninput: (event: Event) => session.updateLevelFromInput(event),
      onchange: (event: Event) => session.updateLevelFromInput(event, true),
    }}
    {#if classic}<div class="classic-label">{surface.tr("gui.create.custom_level")}</div>{/if}
    <div>
      <div class={classic ? "classic-input classic-custom-level" : "custom-level-row"}>
        <input class="custom-level-range" type="range" value={surface.compression.level} {...control} aria-label={custom.rangeAriaLabel} />
        <input
          class="custom-level-number create-option-input"
          class:invalid={Boolean(custom.error)}
          type="number"
          value={custom.value}
          inputmode="numeric"
          {...control}
          aria-label={custom.numberAriaLabel}
          aria-invalid={Boolean(custom.error)}
          aria-describedby={custom.error ? errorId : undefined}
        />
      </div>
      {#if custom.error}
        <small id={errorId} class="custom-level-error" role="status" data-custom-level-error>{custom.error}</small>
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet createAction()}
  {#if !surface.review && session.sources.length > 0}
    <footer class="workspace-action-bar" class:classic>
      <div class="workspace-action-summary">
        <span>{surface.tr("gui.create.output.preview")}</span>
        <strong>{surface.outputPreview}</strong>
        <small>{reviewReason || surface.tr("gui.create.sources.review_hint")}</small>
      </div>
      <button
        id="create-primary-source-action"
        type="button"
        class:primary={!classic}
        class:classic-primary={classic}
        disabled={Boolean(reviewReason)}
        aria-busy={session.preflight.busy()}
        title={reviewReason}
        onclick={() => void session.review()}
      ><Icon name="search" size={16} />{session.view.startLabel(surface.tr("gui.create.sources.review"))}</button>
    </footer>
  {/if}
{/snippet}

{#if !classic}
  <div class="create-sheet modern-create">
    <CreateSourceList {variant} {session} />

    <div class="create-workflow">
      <section class="create-main-panel">
        <div class="create-core-settings">
          <section class="create-choice-group" aria-labelledby="create-format-heading">
            <h2 id="create-format-heading">{surface.tr("gui.create.archive_format")}</h2>
            {@render choices(surface.formats, surface.tr("gui.create.archive_format"), "format-segments")}
            <p class="format-note">{surface.formatNote}</p>
            {@render payloadOptions()}
            <small class="create-format-limit" title={surface.tr("gui.create.rar_not_launch_claim")}>{surface.tr("gui.create.rar_read_only")}</small>
          </section>
          <section class="create-choice-group" aria-labelledby="create-level-heading">
            <h2 id="create-level-heading">{surface.tr("gui.create.compression_presets")}</h2>
            {@render choices(surface.profiles, surface.tr("gui.create.compression_presets"), "preset-row")}
            <div class="level-control">
              <div>
                <strong>{surface.tr("gui.create.compression_level").replace("{level}", String(surface.compression.level))}</strong>
                <span>{surface.compression.detail}</span>
              </div>
              {@render customLevel()}
            </div>
          </section>
        </div>

        <CreateOutputOptions {variant} {session} outputPreview={surface.outputPreview} />

        <details class="create-advanced-disclosure" bind:open={session.advancedOpen}>
          <summary>
            <strong>{surface.tr("gui.create.advanced.title")}</strong>
            <small>{surface.tr("gui.create.advanced.detail")}</small>
            <Icon name="chevron-down" size={16} class="create-advanced-chevron" />
          </summary>
          <div class="create-advanced-grid">
            <div class="create-advanced-column create-advanced-column-primary">
              <CreateProtectionOptions {...surface.protection} />
              <CreateContentPolicyOptions {...surface.content} />
              <div class="recovery-callout">
                <div>
                  <span class="block-label">{surface.tr("gui.recovery.title")}</span>
                  <strong>{surface.recovery.capability}</strong>
                  <p>{surface.tr("gui.create.recovery_separate_jobs")}</p>
                </div>
                <button
                  disabled={surface.recovery.disabled}
                  title={surface.recovery.disabledReason}
                  onclick={surface.recovery.onOpen}
                >{surface.tr("common.change")}</button>
              </div>
            </div>
            <aside class="create-advanced-column create-advanced-column-secondary">
              <CreateSfxOptions {...surface.sfx} />
              <ArchivePresetPicker {...surface.preset} compact />
            </aside>
          </div>
        </details>

        <CreateSetupSummary {...surface.setupSummary} />

        {#if surface.showPreflight && (!surface.review || surface.review.busy)}
          <CreatePreflightStatus {...surface.preflight} />
        {/if}

        {#if surface.review}
          <CreatePlanReview {...surface.review} />
        {/if}
      </section>
    </div>
    {@render createAction()}
  </div>
{:else}
  <div class="classic-dialog-body">
    <section class="classic-property-sheet classic-create">
      <header>
        <div>
          <h1>{surface.tr("gui.screen.create")}</h1>
          <p>{surface.tr(session.sources.length ? "gui.create.real_preflight_body" : "gui.create.sources.empty_body")}</p>
        </div>
      </header>
      <CreateSourceList {variant} {session} />

      <div class="classic-tabs" role="group" aria-label={surface.tr("gui.create.sections")}>
        {#each surface.sections as section (section.id)}
          <button
            type="button"
            class:active={session.section === section.id}
            aria-pressed={session.section === section.id}
            onclick={() => session.showSection(section.id)}
          >{section.label}</button>
        {/each}
      </div>

      <div class="classic-form-grid">
        <div id="classic-create-general" class="classic-label classic-create-section-target">
          {surface.tr("gui.create.archive_name")}
        </div>
        <div class="classic-copy-wrap">{session.view.archivePreviewName()}</div>
        <div class="classic-label">{surface.tr("gui.create.archive_format")}</div>
        {@render choices(surface.formats, surface.tr("gui.create.classic_archive_format"), "format-segments")}
        <div class="classic-label">{surface.tr("gui.create.format_boundary")}</div>
        <div class="classic-copy-wrap">
          {surface.formatNote}
          <small class="create-format-limit" title={surface.tr("gui.create.rar_not_launch_claim")}>{surface.tr("gui.create.rar_read_only")}</small>
        </div>
        {@render payloadOptions()}
        <CreateOutputOptions {variant} {session} outputPreview={surface.outputPreview} />
        <div id="classic-create-compression" class="classic-label classic-create-section-target">
          {surface.tr("gui.create.compression_profile")}
        </div>
        {@render choices(surface.profiles, surface.tr("gui.create.compression_profile"), "preset-row")}
        <div class="classic-label">{surface.tr("gui.create.compression_method")}</div>
        <div class="classic-copy-wrap">{surface.compression.method}</div>
        {@render customLevel()}
        <CreateContentPolicyOptions {...surface.content} />
        <CreateSfxOptions {...surface.sfx} />
        <CreateProtectionOptions {...surface.protection} />
        <div id="classic-create-recovery" class="classic-label classic-create-section-target">
          {surface.tr("gui.recovery.title")}
        </div>
        <div class="classic-copy-wrap">{surface.recovery.capability}</div>
        <div class="classic-label">{surface.tr("gui.create.update_mode")}</div>
        <div class="classic-copy-wrap">{surface.tr("gui.create.add_and_replace_files")}</div>
        <div id="classic-create-preflight" class="classic-create-preflight classic-create-section-target">
          <CreatePreflightStatus {...surface.preflight} />
        </div>
      </div>

      {#if surface.review}
        <div class="classic-plan-review-wrap">
          <CreatePlanReview {...surface.review} />
        </div>
      {/if}

      <div class="classic-preset-wrap">
        <ArchivePresetPicker {...surface.preset} compact />
      </div>
      <CreateSetupSummary {...surface.setupSummary} />
      {@render createAction()}
    </section>
  </div>
{/if}
