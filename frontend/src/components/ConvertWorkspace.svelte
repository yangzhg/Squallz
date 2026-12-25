<script lang="ts" module>
  import type { ComponentProps } from "svelte";
  import type { OutputChecks, OutputReview } from "../lib/archive-output-presentation";
  import type { ConvertWorkspaceVariant } from "../lib/convert-route";
  import type { LevelInput, OutputChoice } from "./ArchiveOutputControls.svelte";

  type CreateProtectionOptionsComponent = typeof import("./CreateProtectionOptions.svelte").default;

  export interface ConvertWorkspaceSurface {
    tr: (key: string, fallback?: string) => string;
    start: {
      label: string;
      disabled: boolean;
      title: string;
      ariaLabel: string;
      busy: boolean;
      onSelect: () => void;
    };
    source: {
      available: boolean;
      onChoose: () => void;
      path: string;
      format: string;
      summary: string;
    };
    destination: string;
    formats: OutputChoice[];
    formatNote: string;
    profiles: OutputChoice[];
    compression: {
      level: number;
      detail: string;
      method: string;
      custom: LevelInput | null;
    };
    advanced: {
      open: boolean;
      detail: string;
      onToggle: (open: boolean) => void;
      onKeydown: (event: KeyboardEvent) => void;
    };
    protection: ComponentProps<CreateProtectionOptionsComponent>;
    safetyNote: string;
    showPreflight: boolean;
    preflight: OutputChecks & {
      lockedReason: string;
      cancellable: boolean;
      onCancel: () => void;
    };
    review: OutputReview | null;
  }
</script>

<script lang="ts">
  import CreatePlanReview from "./CreatePlanReview.svelte";
  import CreatePreflightStatus from "./CreatePreflightStatus.svelte";
  import CreateProtectionOptions from "./CreateProtectionOptions.svelte";
  import Icon from "./Icon.svelte";
  import { outputPreflight, outputReview } from "../lib/archive-output-presentation";
  import { outputChoices, levelInput } from "./ArchiveOutputControls.svelte";

  let { variant, surface }: { variant: ConvertWorkspaceVariant; surface: ConvertWorkspaceSurface } = $props();
  const classic = $derived(variant === "classic");
  const tr = $derived(surface.tr);
  const review = $derived(surface.review && outputReview({ kind: "convert", ...surface.review }, tr));

</script>

{#snippet checks()}
  {@const data = surface.preflight}
  <CreatePreflightStatus
    {variant}
    {...outputPreflight({ kind: "convert", data }, tr)}
    lockMessage={data.lockedReason}
    actionLabel={data.cancellable ? tr(data.cancelPending ? "gui.convert.preflight_cancelling" : "gui.convert.preflight_cancel") : ""}
    onAction={data.onCancel}
  />
{/snippet}

{#snippet customLevel()}
  {#if surface.compression.custom}
    {#if classic}<div class="classic-label">{tr("gui.convert.custom_level")}</div>{/if}
    {@render levelInput(surface.compression.level, surface.compression.custom, classic, `${variant}-convert-custom-level-error`)}
  {/if}
{/snippet}

{#snippet convertAction()}
  {#if !review}
    <footer class="workspace-action-bar" class:classic>
      <div class="workspace-action-summary">
        <span>{tr("gui.convert.destination")}</span>
        <strong aria-live="polite">{surface.destination}</strong>
        <small>{surface.start.title || tr("gui.convert.source_unchanged")}</small>
      </div>
      <button
        id="convert-primary-action"
        type="button"
        class:primary={!classic}
        class:classic-primary={classic}
        disabled={surface.start.disabled}
        title={surface.start.title}
        aria-label={surface.start.ariaLabel}
        aria-busy={surface.start.busy}
        onclick={surface.start.onSelect}
      ><Icon name="repeat" size={17} />{surface.start.label}</button>
    </footer>
  {/if}
{/snippet}

{#if !surface.source.available}
  <section class="workspace-empty-state" class:classic>
    <Icon name="repeat" size={28} />
    <h1 id="convert-workspace-heading" tabindex="-1">{tr("gui.convert.title")}</h1>
    <p>{tr("gui.convert.empty_body")}</p>
    <button
      type="button"
      class:primary={!classic}
      class:classic-primary={classic}
      onclick={surface.source.onChoose}
    ><Icon name="folder-open" size={17} />{tr("gui.convert.choose_source")}</button>
  </section>
{:else if !classic}
  <div class="create-sheet modern-convert">
    <div class="sheet-head">
      <div>
        <h1 id="convert-workspace-heading" tabindex="-1">{tr("gui.convert.title")}</h1>
        <p>{tr("gui.convert.subtitle")}</p>
      </div>
    </div>

    <div class="create-workflow">
      <section class="create-main-panel convert-main-panel">
        <div class="convert-choice-group">
          <span class="field-label">{tr("gui.convert.source")}</span>
          <p class="workspace-readonly-value">{surface.source.path}</p>
        </div>

        <div class="convert-choice-stack">
          <section class="convert-choice-group">
            <span class="field-label">{tr("gui.convert.target_format")}</span>
            {@render outputChoices(surface.formats, tr("gui.convert.target_format"), classic)}
            <p class="format-note">{surface.formatNote}</p>
          </section>
          <section class="convert-choice-group">
            <span class="field-label">{tr("gui.convert.profile")}</span>
            {@render outputChoices(surface.profiles, tr("gui.convert.profile"), classic, true)}
            <div class="level-control">
              <div>
                <strong>{tr("gui.convert.level").replace("{level}", String(surface.compression.level))}</strong>
                <span>{surface.compression.detail}</span>
              </div>
              {@render customLevel()}
            </div>
          </section>
        </div>

        <details
          class="create-advanced-disclosure convert-advanced-disclosure"
          open={surface.advanced.open}
          ontoggle={(event) => surface.advanced.onToggle(event.currentTarget.open)}
        >
          <summary onkeydown={surface.advanced.onKeydown}>
            <span class="create-advanced-summary-icon"><Icon name="settings" size={17} /></span>
            <span>
              <strong>{tr("gui.convert.advanced.title")}</strong>
              <small>{surface.advanced.detail}</small>
            </span>
            <Icon name="chevron-down" size={16} class="create-advanced-chevron" />
          </summary>
          <div class="convert-advanced-grid">
            <CreateProtectionOptions {...surface.protection} />
          </div>
        </details>

        <details class="workspace-summary-disclosure">
          <summary>{tr("gui.convert.details")}</summary>
          <dl class="workflow-detail-list">
            <div><dt>{tr("gui.convert.source_format")}</dt><dd>{surface.source.format} · {surface.source.summary}</dd></div>
            <div><dt>{tr("gui.convert.method")}</dt><dd>{surface.compression.method}</dd></div>
          </dl>
          <p>{surface.safetyNote}</p>
        </details>

        {#if surface.showPreflight}
          {@render checks()}
        {/if}

        {#if review}
          <CreatePlanReview {variant} {...review} />
        {/if}
      </section>

    </div>
    {@render convertAction()}
  </div>
{:else}
  <div class="classic-dialog-body">
    <section class="classic-extract-sheet classic-convert">
      <header>
        <div>
          <h1 id="convert-workspace-heading" tabindex="-1">{tr("gui.convert.title")}</h1>
          <p>{tr("gui.convert.classic_intro")}</p>
        </div>
      </header>

      <div class="classic-form-grid">
        <div class="classic-label">{tr("gui.convert.source")}</div>
        <p class="workspace-readonly-value">{surface.source.path}</p>
        <div class="classic-label">{tr("gui.convert.source_format")}</div>
        <p class="workspace-readonly-value">{surface.source.format} · {surface.source.summary}</p>
        <div class="classic-label">{tr("gui.convert.target_format")}</div>
        {@render outputChoices(surface.formats, tr("gui.convert.target_format"), classic)}
        <div class="classic-label">{tr("gui.create.format_boundary")}</div>
        <p class="workspace-readonly-value">{surface.formatNote}</p>
        <div class="classic-label">{tr("gui.convert.profile")}</div>
        {@render outputChoices(surface.profiles, tr("gui.convert.profile"), classic, true)}
        <div class="classic-label">{tr("gui.convert.method")}</div>
        <p class="workspace-readonly-value">{surface.compression.method}</p>
        {@render customLevel()}
        <CreateProtectionOptions {...surface.protection} />
      </div>

      {#if surface.showPreflight}
        <div class="classic-workflow-status-wrap">
          {@render checks()}
        </div>
      {/if}

      {#if review}
        <div class="classic-plan-review-wrap">
          <CreatePlanReview {variant} {...review} />
        </div>
      {/if}
      {@render convertAction()}
    </section>
  </div>
{/if}
