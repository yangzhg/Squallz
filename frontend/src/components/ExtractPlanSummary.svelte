<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { ExtractPresentation } from "../lib/extract-presentation";
  import { extractOverwriteLabel } from "../lib/archive-option-labels";
  import { formatBytes } from "../lib/format";
  import { tFallback as tr } from "../lib/i18n.svelte";

  let { view }: { view: ExtractPresentation } = $props();
  const session = $derived(view.session);
  const phase = $derived(session.plan.phase);
  const plan = $derived(session.plan.plan);
  const failed = $derived(phase === "error" || phase === "blocked");
  const statusIcon = $derived(failed ? "alert-triangle"
    : phase === "ready" ? "check-circle" : phase === "loading" ? "hourglass" : "archive");
  let headingElement: HTMLHeadingElement;

  function retry(event: MouseEvent) {
    if (document.activeElement === event.currentTarget) headingElement.focus();
    void session.retry();
  }
</script>

{#snippet metric(label: string, value: string, warning = false)}
  <div class:warning><dt>{label}</dt><dd>{value}</dd></div>
{/snippet}

<section
  class="extract-plan-summary"
  aria-labelledby="extract-plan-heading"
  aria-busy={phase === "loading"}
  aria-live="polite"
>
  <header>
    <h2 id="extract-plan-heading" tabindex="-1" bind:this={headingElement}>{tr("gui.extract.plan_heading")}</h2>
    <strong class="extract-plan-status" class:ready={phase === "ready"} class:warning={failed}>
      <Icon name={statusIcon} size={15} />{view.extractPlanStatusLabel()}
    </strong>
  </header>
  {#if phase !== "ready"}
    <p class:extract-warning={failed}>{view.extractPlanDescription()}</p>
  {/if}
  {#if failed}
    <div class="inline-actions">
      <button type="button" onclick={retry}>
        <Icon name="rotate-cw" size={15} />
        {phase === "blocked" ? tr("gui.extract.plan_recheck_space") : tr("gui.extract.plan_retry")}
      </button>
    </div>
  {/if}
  {#if plan}
    {@const conflicts = plan.estimated_conflicts.toLocaleString()}
    {@const links = plan.symlinks + plan.hardlinks}
    {@const scope = [
      plan.files && `${tr("common.files")} ${plan.files.toLocaleString()}`,
      plan.directories && `${tr("common.directories")} ${plan.directories.toLocaleString()}`,
      links && `${tr("gui.extract.plan_links")} ${links.toLocaleString()}`,
      plan.other && `${tr("gui.attr.other")} ${plan.other.toLocaleString()}`,
    ].filter(Boolean).join(" · ")}
    <dl class="extract-facts">
      {@render metric(tr("gui.extract.plan_conflicts"), plan.estimated_conflicts
        ? tr("gui.extract.plan_conflict_action", { count: conflicts, action: extractOverwriteLabel(session.state.overwrite) })
        : conflicts, plan.estimated_conflicts > 0)}
      {@render metric(tr("gui.extract.plan_scope", { entries: plan.entries.toLocaleString() }), scope)}
      {@render metric(tr("gui.extract.plan_size"), formatBytes(plan.total_bytes))}
      {@render metric(tr("common.required"), formatBytes(plan.required_free_bytes))}
      {@render metric(tr("common.available"), formatBytes(plan.available_bytes), !plan.space_ok)}
    </dl>
    <p>{tr("gui.extract.plan_snapshot_note")}</p>
  {/if}
  <div class="extract-safety">
    <strong><Icon name="shield-check" size={16} />{tr("gui.extract.safety_guards_on")}</strong>
    <p>{tr("gui.extract.blocked_conditions_body")}</p>
    {#if session.state.verifySfx}<p>{tr("gui.extract.verify_sfx")}</p>{/if}
  </div>
</section>
