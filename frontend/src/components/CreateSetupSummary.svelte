<script lang="ts">
  import Icon from "./Icon.svelte";

  let { variant, ariaLabel, heading, items }: {
    variant: "modern" | "classic";
    ariaLabel: string;
    heading: string;
    items: Array<{ id: string; label: string; value: string; detail: string }>;
  } = $props();
</script>

<details class="workspace-summary-disclosure" class:classic-create-summary-wrap={variant === "classic"}>
  <summary>
    <strong>{heading}</strong>
    {#if variant === "modern"}<Icon name="chevron-down" size={16} class="create-advanced-chevron" />{/if}
  </summary>
  <dl class="create-setup-summary create-setup-summary-grid" aria-label={ariaLabel}>
    {#each items as item (item.id)}
      <div class="create-setup-summary-item">
        <dt>{item.label}</dt>
        <dd>
          <strong>{item.value}</strong>
          <small>{item.detail}</small>
        </dd>
      </div>
    {/each}
  </dl>
</details>
