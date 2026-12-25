<script lang="ts" module>
  import type { CreateSession } from "../lib/create-session.svelte";
  export type CreateWorkspaceVariant = "modern" | "classic";
  export type CreateWorkspaceProps = { variant: CreateWorkspaceVariant; session: CreateSession };
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { tFallback as tr } from "../lib/i18n.svelte";
  import type { CreateDestinationBase } from "../lib/ipc";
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

  let { variant, session }: CreateWorkspaceProps = $props();
  const classic = $derived(variant === "classic");
  const view = $derived(session.view);
  const state = $derived(session.options.state);
  const groups = $derived(view.choices());
  const locked = $derived(view.optionsLockedReason());
  const review = $derived(view.review(variant));
  const output = $derived(view.outputPreview());
  const showAction = $derived(!review && session.sources.length > 0);
  const reviewReason = $derived(session.configurationPending ? view.configurationPendingMessage() : view.sourcesLockedReason());
  const sections = [
    ["general", "gui.settings.section.general"], ["compression", "gui.create.section_compression"],
    ["content", "gui.create.section_content"], ["security", "gui.settings.section.security"],
    ["volumes", "gui.create.section_volumes"], ["recovery", "gui.recovery.title"],
    ["preflight", "gui.create.input_preflight"],
  ] as const;

  onMount(() => {
    if (session.port.primaryFocusPending()) session.port.focusPrimary();
  });
</script>

{#snippet choices(items: typeof groups.formats, label: string, modernClass: string)}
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
  {#if groups.payloads.length}
    {@const label = tr("gui.presets.sqz_inner_format")}
    <div class={classic ? "classic-label" : "field-label"}>{label}</div>
    {@render choices(groups.payloads, label, "format-segments")}
  {/if}
{/snippet}

{#snippet customLevel()}
  {#if state.profile === "custom"}
    {@const error = session.options.levelIssue ? view.issue(session.options.levelIssue) : ""}
    {@const errorId = `custom-create-level-error-${variant}`}
    {@const control = {
      min: 1, max: 9, disabled: Boolean(locked), title: locked,
      oninput: (event: Event) => session.updateLevelFromInput(event),
      onchange: (event: Event) => session.updateLevelFromInput(event, true),
    }}
    {#if classic}<div class="classic-label">{tr("gui.create.custom_level")}</div>{/if}
    <div>
      <div class={classic ? "classic-input classic-custom-level" : "custom-level-row"}>
        <input class="custom-level-range" type="range" value={state.customLevel} {...control} aria-label={tr("gui.create.custom_compression_level")} />
        <input
          class="custom-level-number create-option-input"
          class:invalid={Boolean(error)}
          type="number"
          value={state.invalidLevelInput ?? state.customLevel}
          inputmode="numeric"
          {...control}
          aria-label={tr("gui.create.custom_compression_level_number")}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      {#if error}
        <small id={errorId} class="custom-level-error" role="status" data-custom-level-error>{error}</small>
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet destination()}
  <label class="create-option-field">
    <span>{tr("gui.create.output.destination.title")}</span>
    <select
      value={state.destinationBase}
      disabled={Boolean(locked)}
      title={locked || output.location}
      aria-describedby="create-output-preview"
      onchange={(event) => session.edit({ kind: "destinationBase", value: event.currentTarget.value as CreateDestinationBase })}
    >
      <option value="ask">{tr("gui.create.output.destination.ask")}</option>
      <option value="source_parent">{tr("gui.create.output.destination.source_parent")}</option>
      <option value="default_directory">{tr("gui.create.output.destination.default_directory")}</option>
    </select>
  </label>
  <div id="create-output-preview" class="create-destination-preview" role="status" aria-label={tr("gui.create.output.preview")}>
    <strong>{output.name}</strong>
    <small>{output.location}</small>
  </div>
{/snippet}

{#snippet outputOptions()}
  {#if !review && !session.sources.length}
    <div class="create-destination-row">{@render destination()}</div>
  {/if}
  <CreateOutputOptions {variant} {session} />
{/snippet}

{#snippet presetPicker()}
  <ArchivePresetPicker instanceId={`${variant}-create`} {variant} kind="create" session={session.port.presets()} compact />
{/snippet}

{#snippet createAction()}
  {#if showAction}
    <footer class="workspace-action-bar create-destination-row" class:classic>
      {@render destination()}
      <button
        id="create-primary-source-action"
        type="button"
        class:primary={!classic}
        class:classic-primary={classic}
        disabled={Boolean(reviewReason)}
        aria-busy={session.preflight.busy()}
        title={reviewReason || tr("gui.create.sources.review_hint")}
        onclick={() => void session.review()}
      ><Icon name="search" size={16} />{view.startLabel(tr("gui.create.sources.review"))}</button>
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
            <h2 id="create-format-heading">{tr("gui.create.archive_format")}</h2>
            {@render choices(groups.formats, tr("gui.create.archive_format"), "format-segments")}
            <p class="format-note">{view.formatNoteFor()}</p>
            {@render payloadOptions()}
            <small class="create-format-limit" title={tr("gui.create.rar_not_launch_claim")}>{tr("gui.create.rar_read_only")}</small>
          </section>
          <section class="create-choice-group" aria-labelledby="create-level-heading">
            <h2 id="create-level-heading">{tr("gui.create.compression_presets")}</h2>
            {@render choices(groups.profiles, tr("gui.create.compression_presets"), "preset-row")}
            <div class="level-control">
              <div>
                <strong>{tr("gui.create.compression_level", { level: session.options.compressionLevel })}</strong>
                <span>{view.profileDetail(state.profile)}</span>
              </div>
              {@render customLevel()}
            </div>
          </section>
        </div>

        {@render outputOptions()}

        <details class="create-advanced-disclosure" bind:open={session.advancedOpen}>
          <summary>
            <strong>{tr("gui.create.advanced.title")}</strong>
            <small>{tr("gui.create.advanced.detail")}</small>
            <Icon name="chevron-down" size={16} class="create-advanced-chevron" />
          </summary>
          <div class="create-advanced-grid">
            <div class="create-advanced-column create-advanced-column-primary">
              <CreateProtectionOptions {...view.protectionOptions(variant)} />
              <CreateContentPolicyOptions {variant} {session} />
              <div class="recovery-callout">
                <div>
                  <span class="block-label">{tr("gui.recovery.title")}</span>
                  <strong>{view.formatRecovery()}</strong>
                  <p>{tr("gui.create.recovery_separate_jobs")}</p>
                </div>
                <button
                  disabled={Boolean(locked)}
                  title={locked}
                  onclick={session.port.openRecovery}
                >{tr("common.change")}</button>
              </div>
            </div>
            <aside class="create-advanced-column create-advanced-column-secondary">
              <CreateSfxOptions {variant} {session} />
              {@render presetPicker()}
            </aside>
          </div>
        </details>

        <CreateSetupSummary {variant} {session} {output} />

        {#if session.preflight.state.phase !== "idle" && (!review || review.busy)}
          <CreatePreflightStatus {...view.preflightStatus(variant)} />
        {/if}

        {#if review}
          <CreatePlanReview {...review} />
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
          <h1>{tr("gui.screen.create")}</h1>
          <p>{tr(session.sources.length ? "gui.create.real_preflight_body" : "gui.create.sources.empty_body")}</p>
        </div>
      </header>
      <CreateSourceList {variant} {session} />

      <div class="classic-tabs" role="group" aria-label={tr("gui.create.sections")}>
        {#each sections as [id, label] (id)}
          <button
            type="button"
            class:active={session.section === id}
            aria-pressed={session.section === id}
            onclick={() => session.showSection(id)}
          >{tr(label)}</button>
        {/each}
      </div>

      <div class="classic-form-grid">
        <div id="classic-create-general" class="classic-label classic-create-section-target">
          {tr("gui.create.archive_format")}
        </div>
        {@render choices(groups.formats, tr("gui.create.classic_archive_format"), "format-segments")}
        <div class="classic-label">{tr("gui.create.format_boundary")}</div>
        <div class="classic-copy-wrap">
          {view.formatNoteFor()}
          <small class="create-format-limit" title={tr("gui.create.rar_not_launch_claim")}>{tr("gui.create.rar_read_only")}</small>
        </div>
        {@render payloadOptions()}
        {@render outputOptions()}
        <div id="classic-create-compression" class="classic-label classic-create-section-target">
          {tr("gui.create.compression_profile")}
        </div>
        {@render choices(groups.profiles, tr("gui.create.compression_profile"), "preset-row")}
        <div class="classic-label">{tr("gui.create.compression_method")}</div>
        <div class="classic-copy-wrap">{view.methodLabel()}</div>
        {@render customLevel()}
        <CreateContentPolicyOptions {variant} {session} />
        <CreateSfxOptions {variant} {session} />
        <CreateProtectionOptions {...view.protectionOptions(variant)} />
        <div id="classic-create-recovery" class="classic-label classic-create-section-target">
          {tr("gui.recovery.title")}
        </div>
        <div class="classic-copy-wrap">{view.formatRecovery()}</div>
        <div class="classic-label">{tr("gui.create.update_mode")}</div>
        <div class="classic-copy-wrap">{tr("gui.create.add_and_replace_files")}</div>
        <div id="classic-create-preflight" class="classic-create-preflight classic-create-section-target">
          <CreatePreflightStatus {...view.preflightStatus(variant)} />
        </div>
      </div>

      {#if review}
        <div class="classic-plan-review-wrap">
          <CreatePlanReview {...review} />
        </div>
      {/if}

      <div class="classic-preset-wrap">
        {@render presetPicker()}
      </div>
      <CreateSetupSummary {variant} {session} {output} />
      {@render createAction()}
    </section>
  </div>
{/if}
