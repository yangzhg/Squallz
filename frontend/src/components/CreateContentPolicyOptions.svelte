<script lang="ts">
  import type { CreateWorkspaceProps } from "./CreateWorkspace.svelte";
  import { tFallback as tr } from "../lib/i18n.svelte";
  import { createContentPolicyLabel } from "../lib/archive-option-labels";
  import ExcludeRulesEditor from "./ExcludeRulesEditor.svelte";
  import Icon from "./Icon.svelte";

  let { variant, session }: CreateWorkspaceProps = $props();
  const value = $derived(session.options.state.contentPolicy);
  const disabledReason = $derived(session.view.optionsLockedReason());
  const disabled = $derived(Boolean(disabledReason));
  const policies = $derived([
    { id: "cross_platform_clean", detail: tr("gui.create.content_policy.clean_detail") },
    { id: "keep_all_files", detail: tr("gui.create.content_policy.keep_all_detail") },
    { id: "custom", detail: tr("gui.create.content_policy.custom_detail") },
  ] as const);
</script>

{#snippet policyFields()}
  <div class="content-policy-options" role="radiogroup" aria-label={tr("gui.create.content_policy.title")}>
    {#each policies as { id: policy, detail } (policy)}
      {@const title = createContentPolicyLabel(policy)}
      <label class="content-policy-option" class:selected={value === policy} class:disabled title={disabledReason}>
        <input
          type="radio"
          name={`${variant}-create-content-policy`}
          value={policy}
          checked={value === policy}
          {disabled}
          aria-describedby={`${variant}-content-policy-${policy}-detail`}
          aria-label={disabledReason ? `${title} · ${disabledReason}` : title}
          onchange={() => session.edit({ kind: "contentPolicy", value: policy })}
        />
        <span class="content-policy-copy">
          <strong>
            {title}
            {#if policy === "cross_platform_clean"}
              <em>{tr("gui.create.content_policy.recommended")}</em>
            {/if}
          </strong>
          <small id={`${variant}-content-policy-${policy}-detail`}>{detail}</small>
        </span>
      </label>
    {/each}
  </div>

  {#if value === "custom"}
    {@const rules = session.options.excludeRules}
    <ExcludeRulesEditor
      title={tr("gui.excludes.title")}
      hint={tr("gui.excludes.create_hint")}
      countLabel={tr("gui.excludes.count", { count: rules.length })}
      value={session.options.state.excludeText}
      placeholder={tr("gui.excludes.placeholder")}
      ariaLabel={tr("gui.create.exclude_glob_rules")}
      {rules}
      emptyLabel={tr("gui.create.no_rules")}
      {disabled}
      {disabledReason}
      onInput={(value) => session.edit({ kind: "excludeText", value })}
    />
  {/if}
{/snippet}

{#if variant === "modern"}
  <section class="content-policy-card">
    <h2><Icon name="folder-open" size={16} />{tr("gui.create.content_policy.title")}</h2>
    <p>{tr("gui.create.content_policy.intro")}</p>
    {@render policyFields()}
  </section>
{:else}
  <div id="classic-create-content" class="classic-label classic-create-section-target">{tr("gui.create.content_policy.title")}</div>
  <div class="classic-input content-policy-classic">{@render policyFields()}</div>
{/if}
