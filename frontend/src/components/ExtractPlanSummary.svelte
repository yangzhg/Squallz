<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { ExtractPresentation } from "../lib/extract-presentation";
  import { formatBytes } from "../lib/format";
  import { tFallback as tr } from "../lib/i18n.svelte";

  let { view }: { view: ExtractPresentation } = $props();
  const session = $derived(view.session);
  const phase = $derived(session.plan.phase);
  const plan = $derived(session.plan.plan);
  const status = $derived(view.extractPlanStatus());
  const statusIcon = $derived(status.warning ? "alert-triangle"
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
    <div class="inline-actions">
      <strong class="extract-plan-status" class:ready={phase === "ready" && !status.warning} class:warning={status.warning}>
        <Icon name={statusIcon} size={15} />{status.label}
      </strong>
      {#if status.retry}
        <button type="button" title={status.retry} aria-label={status.retry} onclick={retry}>
          <Icon name="rotate-cw" size={15} />{#if phase !== "ready"}{status.retry}{/if}
        </button>
      {/if}
    </div>
  </header>
  {#if status.description}<p class:extract-warning={status.warning}>{status.description}</p>{/if}
  {#if plan}
    {@const expanded = session.state.scope === "selection" && plan.entries > session.state.selection.length
      && session.state.selection.some((path) => path.endsWith("/"))}
    {@const links = plan.symlinks + plan.hardlinks}
    {@const scope = [
      plan.files && `${tr("common.files")} ${plan.files.toLocaleString()}`,
      plan.directories && `${tr("common.directories")} ${plan.directories.toLocaleString()}`,
      links && `${tr("gui.extract.plan_links")} ${links.toLocaleString()}`,
      plan.other && `${tr("gui.attr.other")} ${plan.other.toLocaleString()}`,
    ].filter(Boolean).join(" · ")}
    <dl class="extract-facts">
      {@render metric(tr(expanded ? "gui.extract.plan_with_children" : "gui.extract.plan_scope",
        { entries: plan.entries.toLocaleString() }), scope)}
      {@render metric(tr("gui.extract.plan_size"), formatBytes(plan.total_bytes))}
      {@render metric(tr("common.required"), formatBytes(plan.required_free_bytes))}
      {@render metric(tr("common.available"), formatBytes(plan.available_bytes), !plan.space_ok)}
    </dl>
  {/if}
  {#if session.state.verifySfx}<p>{tr("gui.extract.verify_sfx")}</p>{/if}
  <details class="workspace-summary-disclosure">
    <summary>{tr("gui.extract.safety_guards_on")}</summary>
    <p>{tr("gui.extract.plan_snapshot_note")}</p>
    <p>{tr("gui.extract.blocked_conditions_body")}</p>
  </details>
</section>
