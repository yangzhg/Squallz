<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { outputReview } from "../lib/archive-output-presentation";

  let {
    variant,
    ariaLabel,
    eyebrow,
    heading,
    description,
    outputName,
    items,
    confirmLabel,
    cancelLabel,
    busy,
    onConfirm,
    onCancel,
  }: ReturnType<typeof outputReview> & { variant: "modern" | "classic" } = $props();
</script>

<section
  class="create-plan-review"
  class:classic={variant === "classic"}
  aria-label={ariaLabel}
  tabindex="-1"
>
  <div class="create-plan-review-copy">
    <span>{eyebrow}</span>
    <h2>{heading}</h2>
    <p>{description}</p>
    <strong class="create-plan-review-output"><Icon name="archive" size={16} />{outputName}</strong>
  </div>
  <dl class="create-plan-review-metrics">
    {#each items as item (item.id)}
      <div>
        <dt>{item.label}</dt>
        <dd>{item.value}</dd>
      </div>
    {/each}
  </dl>
  <div class="create-plan-review-actions">
    <button type="button" disabled={busy} onclick={onCancel}>{cancelLabel}</button>
    <button
      type="button"
      class:primary={variant === "modern"}
      class:classic-primary={variant === "classic"}
      disabled={busy}
      aria-busy={busy}
      onclick={onConfirm}
    ><Icon name={busy ? "hourglass" : "play"} size={16} />{confirmLabel}</button>
  </div>
</section>
