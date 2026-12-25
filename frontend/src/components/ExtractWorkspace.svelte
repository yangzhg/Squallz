<script lang="ts" module>
  import type { ExtractWorkspaceSession } from "../lib/extract-workspace.svelte";
  import type { ExtractPresentation } from "../lib/extract-presentation";
  import type { ArchivePresetSession } from "../lib/archive-presets.svelte";
  export type ExtractWorkspaceVariant = "modern" | "classic";
  export interface ExtractWorkspaceBridge {
    archiveTitle: string;
    archiveLine: string;
    password: string;
    warning: string;
    testEnabled: boolean;
    onReady: () => void;
    onBatch: () => void;
    onTest: () => void;
  }
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import ArchivePresetPicker from "./ArchivePresetPicker.svelte";
  import ExtractPlanSummary from "./ExtractPlanSummary.svelte";
  import Icon from "./Icon.svelte";
  import { tFallback as tr } from "../lib/i18n.svelte";
  import { extractOverwriteLabel, extractSymlinkLabel } from "../lib/archive-option-labels";
  import type { ExtractDestinationMode, ExtractOverwriteMode, ExtractSymlinkMode } from "../lib/extract-options-draft.svelte";
  let { variant, session, view, presets, bridge }: {
    variant: ExtractWorkspaceVariant;
    session: ExtractWorkspaceSession;
    view: ExtractPresentation;
    presets: ArchivePresetSession;
    bridge: ExtractWorkspaceBridge;
  } = $props();
  const extractDestinationModes: ExtractDestinationMode[] = ["smart", "archive", "same", "choose"];
  const extractOverwriteModes: ExtractOverwriteMode[] = ["ask", "skip", "overwrite", "rename"];
  const extractSymlinkModes: ExtractSymlinkMode[] = ["preserve", "skip", "follow"];
  const labelWithDisabledReason = (label: string, reason: string) => reason ? `${label} · ${reason}` : label;
  const classic = $derived(variant === "classic");
  const archiveRequiredReason = $derived(session.archiveRequiredReason);
  const startBlockedReason = $derived(view.extractStartBlockedReason());
  const startLabel = $derived(view.extractActionLabel());
  const plan = $derived(session.plan.plan);
  const destinations = $derived(extractDestinationModes.map((mode) => {
    const busy = mode === "choose" && session.choosing;
    const reason = archiveRequiredReason || (busy ? session.pickerWait : "");
    const label = busy ? tr("gui.extract.choosing_destination")
      : mode === "choose" ? tr("gui.extract.pick_another_folder")
      : view.extractDestinationTitle(mode);
    return { mode, busy, reason, label, selected: session.state.destinationMode === mode };
  }));
  onMount(() => bridge.onReady());
</script>

{#snippet workspace()}
  <header class:sheet-head={!classic}>
    <div>
      <h1 id="extract-workspace-heading" tabindex="-1">{tr("gui.extract.settings_title")}</h1>
      {#if session.archive}
        <p class="extract-source">
          <Icon name="archive" size={15} />{classic ? bridge.archiveLine : bridge.archiveTitle}
          <span>· {view.extractSelectionLabel()}</span>
        </p>
      {/if}
    </div>
    <button
      class={classic ? "classic-primary" : "primary sheet-action"}
      disabled={Boolean(startBlockedReason)}
      title={startBlockedReason || view.extractDestinationHint()}
      aria-label={labelWithDisabledReason(startLabel, startBlockedReason)}
      aria-describedby={plan ? "extract-destination-path" : undefined}
      onclick={() => void session.start()}
    ><Icon name="folder-open" size={17} />{startLabel}</button>
  </header>

  <div class="extract-layout">
    <div class="extract-essentials-grid">
      <section aria-labelledby="extract-destination-heading">
        <h2 id="extract-destination-heading">{tr("gui.extract.dest")}</h2>
        <div class="destination-grid" role="group" aria-labelledby="extract-destination-heading">
          {#each destinations as choice (choice.mode)}
            <button
              class:selected={choice.selected}
              aria-pressed={choice.selected}
              aria-busy={choice.busy}
              disabled={Boolean(choice.reason)}
              title={choice.reason || view.extractDestinationDetail(choice.mode)}
              aria-label={labelWithDisabledReason(choice.label, choice.reason)}
              onclick={() => void session.selectDestination(choice.mode)}
            >
              <Icon name="check" size={15} class="extract-destination-check" />
              {choice.label}
            </button>
          {/each}
        </div>
        <div class="extract-destination-detail" aria-live="polite">
          <span>{plan ? tr("gui.extract.final_destination") : view.extractDestinationFieldLabel()}</span>
          <strong id="extract-destination-path">{plan?.destination ?? session.displayDestination}</strong>
          {#if plan}
            <p>{view.extractPlanLayoutLabel()}</p>
          {:else if session.archive && session.state.destinationMode === "smart"}
            <p>{tr("gui.extract.smart_tip")}</p>
          {/if}
        </div>
        <div class="extract-policy-fields">
          <label class="operation-field">
            <span class:extract-warning={Boolean(plan?.estimated_conflicts)}>
              {plan?.estimated_conflicts
                ? tr("gui.extract.conflict_count", { count: plan.estimated_conflicts.toLocaleString() })
                : tr("gui.extract.conflict_policy")}
            </span>
            <select class="operation-input" value={session.state.overwrite} disabled={!session.archive}
              onchange={(event) => session.selectPolicy({ kind: "overwrite", value: event.currentTarget.value as ExtractOverwriteMode })}>
              {#each extractOverwriteModes as mode (mode)}<option value={mode}>{extractOverwriteLabel(mode)}</option>{/each}
            </select>
          </label>
          <label class="operation-field">
            <span>{tr("gui.extract.symlink_policy")}</span>
            <select class="operation-input" value={session.state.symlinks} disabled={!session.archive}
              onchange={(event) => session.selectPolicy({ kind: "symlinks", value: event.currentTarget.value as ExtractSymlinkMode })}>
              {#each extractSymlinkModes as mode (mode)}<option value={mode}>{extractSymlinkLabel(mode)}</option>{/each}
            </select>
          </label>
        </div>
        <dl class="extract-facts">
          <div><dt>{tr("gui.extract.password")}</dt><dd>{bridge.password}</dd></div>
          <div>
            <dt>{tr("gui.archive.encoding")}</dt>
            <dd>{view.extractEncodingLabel()}
              {#if session.archive?.garbled_count || session.archive?.non_utf8_name_count}
                <p class="extract-warning">{bridge.warning}</p>
              {/if}
            </dd>
          </div>
        </dl>
      </section>
      <ExtractPlanSummary {view} />
    </div>
    <ArchivePresetPicker instanceId={`${variant}-extract`} {variant} compact kind="extract" session={presets} />
    <div class="inline-actions">
      <button disabled={!bridge.testEnabled} title={archiveRequiredReason} onclick={bridge.onTest}>
        <Icon name="check-circle" size={15} />{tr("gui.action.test_archive")}
      </button>
      <button disabled={!session.archive} title={archiveRequiredReason} onclick={bridge.onBatch}>
        <Icon name="list" size={15} />{tr("gui.extract.review_batch")}
      </button>
    </div>
  </div>
{/snippet}

{#if classic}
  <div class="classic-dialog-body">
    <section class="classic-extract-sheet classic-extract">{@render workspace()}</section>
  </div>
{:else}
  <div class="extract-view modern-extract">{@render workspace()}</div>
{/if}
