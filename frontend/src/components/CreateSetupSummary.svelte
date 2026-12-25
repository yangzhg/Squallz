<script lang="ts">
  import Icon from "./Icon.svelte";

  import { tFallback as tr } from "../lib/i18n.svelte";
  import type { CreateWorkspaceProps } from "./CreateWorkspace.svelte";
  import type { CreateOutputPreview } from "../lib/create-presentation";

  let { variant, session, output }: CreateWorkspaceProps & { output: CreateOutputPreview } = $props();
  let open = $state(false);
</script>

<details bind:open class="workspace-summary-disclosure" class:classic-create-summary-wrap={variant === "classic"}>
  <summary>
    <strong>{tr("gui.create.setup.heading")}</strong>
    {#if variant === "modern"}<Icon name="chevron-down" size={16} class="create-advanced-chevron" />{/if}
  </summary>
  {#if open}
    <dl class="create-setup-summary-grid" aria-label={tr("gui.create.setup.aria")}>
      {#each session.view.setupSummaryItems(output) as item}
        <div class="create-setup-summary-item">
          <dt>{item.label}</dt>
          <dd><strong>{item.value}</strong><small>{item.detail}</small></dd>
        </div>
      {/each}
    </dl>
  {/if}
</details>
