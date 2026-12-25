<script lang="ts" module>
  import type { ComponentProps, Snippet } from "svelte";
  import { createDeferredComponentLoader } from "../lib/deferred-component";

  type Browser = typeof import("./ArchiveBrowser.svelte").default;
  export type ArchiveBrowserSurface = Omit<ComponentProps<Browser>, "navigation">;
  const browserLoader = createDeferredComponentLoader<Browser>(() => import("./ArchiveBrowser.svelte"));
</script>

<script lang="ts">
  import DeferredView from "./DeferredView.svelte";

  let { surface, navigation }: { surface: ArchiveBrowserSurface; navigation?: Snippet } = $props();
  const classic = $derived(surface.view.variant === "classic");
</script>

<DeferredView loader={browserLoader} {classic} class={classic ? "" : "modern-browser-deferred-state"}
  loadingTitle={surface.tr("gui.archive.browser_loading")} loadingBody={surface.tr("gui.archive.browser_loading_body")}
  failureTitle={surface.tr("gui.archive.browser_load_failed")} failureBody={surface.tr("gui.archive.browser_load_failed_body")}
  retryLabel={surface.tr("gui.archive.browser_retry")}>
  {#snippet frame(content)}
    {#if classic}
      <div class="classic-body classic-browser-deferred">{@render content()}</div>
    {:else}
      {@render content()}
    {/if}
  {/snippet}
  {#snippet children(ArchiveBrowser)}<ArchiveBrowser {...surface} {navigation} />{/snippet}
</DeferredView>
