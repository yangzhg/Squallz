<script lang="ts">
  import Icon from "./Icon.svelte";

  import { tFallback as tr } from "../lib/i18n.svelte";
  import type { CreateWorkspaceProps } from "./CreateWorkspace.svelte";

  let { session, variant }: CreateWorkspaceProps = $props();
  const enabled = $derived(session.options.state.sfxEnabled);
  const loading = $derived(!session.capabilityReady);
  const { available, target } = $derived(session.capability);
  const disabledReason = $derived(session.view.optionsLockedReason() || (loading ? tr("gui.create.sfx_capability_loading") : ""));
  const disabled = $derived(!available || Boolean(disabledReason));

  function changeEnabled(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const requested = input.checked;
    // Keep the control in sync when the parent rejects this change.
    input.checked = enabled;
    session.edit({ kind: "sfxEnabled", value: requested });
  }
</script>

{#snippet fields()}
  {@const toggleLabel = tr("gui.create.sfx_toggle")}
  <label class="create-option-check" class:disabled title={disabledReason}>
    <input
      type="checkbox"
      checked={enabled}
      {disabled}
      aria-describedby={`${variant}-create-sfx-detail`}
      aria-label={disabledReason ? `${toggleLabel} · ${disabledReason}` : toggleLabel}
      onchange={changeEnabled}
    />
    <span>{toggleLabel}</span>
  </label>
  {#if !loading}
    {@const targetLabel = tr(`gui.create.sfx_target_${target}`)}
    <div
      class="create-sfx-target"
      aria-label={`${tr("gui.create.sfx_target_platform")}: ${targetLabel}`}
    >
      <Icon name="panel-top" size={16} />
      <div>
        <span>{tr("gui.create.sfx_target_platform")}</span>
        <strong>{targetLabel} · {session.view.sfxOutputLabel()}</strong>
        <small>{tr("gui.create.sfx_current_runtime_note")}</small>
      </div>
    </div>
  {/if}
  <div id={`${variant}-create-sfx-detail`} class="volume-preview">{session.view.sfxSummary()}</div>
  {#if loading}
    <small class="create-option-help" role="status">{disabledReason}</small>
  {:else if enabled}
    <p class="create-output-warning create-sfx-signing-warning" role="status" aria-live="polite">
      <Icon name="shield-alert" size={16} />
      <span>
        <strong>{tr("gui.create.sfx_unsigned_heading")}</strong>
        <span>{tr(`gui.create.sfx_signing_${target}`)}</span>
      </span>
    </p>
  {:else if !available}
    <small class="create-option-error" role="status">{session.view.sfxUnavailableMessage()}</small>
  {:else}
    <small class="create-option-help">{tr("gui.create.sfx_enable_hint")}</small>
  {/if}
{/snippet}

{#if variant === "modern"}
  <section class="create-option-card">
    <h2><Icon name="archive" size={16} />{tr("gui.create.self_extracting")}</h2>
    {@render fields()}
  </section>
{:else}
  <div class="classic-label">{tr("gui.create.self_extracting")}</div>
  <div id="classic-create-security" class="classic-input create-option-classic classic-create-section-target">{@render fields()}</div>
{/if}
