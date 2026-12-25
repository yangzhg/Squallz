<script lang="ts">
  import type { CreateDraftEdit } from "../lib/create-options-draft.svelte";
  import type { CreateSession } from "../lib/create-session.svelte";
  import { tFallback as tr } from "../lib/i18n.svelte";
  import Icon from "./Icon.svelte";

  type Choice = {
    edit: Extract<CreateDraftEdit, { kind: "destinationBase" | "completion" | "postSuccess" }>;
    title: string;
    detail: string;
    reason?: string;
  };

  let { variant, session, outputPreview }: {
    variant: "modern" | "classic";
    session: CreateSession;
    outputPreview: string;
  } = $props();

  const state = $derived(session.options.state);
  const instanceId = $derived(`${variant}-create-output`);
  const locked = $derived(session.view.optionsLockedReason());
  const folder = $derived(session.port.read().defaultDirectory);
  const trash = $derived(session.port.trashName());
  const fileManager = $derived(session.port.fileManager());
  const moveOriginals = $derived(state.postSuccess === "trash_source");
  const test = $derived(session.options.effectiveTestAfterCreate);
  const integrityDetail = $derived(moveOriginals
    ? tr("gui.create.output.integrity.required_detail", { trash })
    : tr("gui.create.output.integrity.detail"));
  const completionSummary = $derived([
    state.completion !== "none" && session.view.completionSummaryLabel(),
    test && session.view.integritySummaryLabel(),
    session.view.sourceHandlingSummaryLabel(),
  ].filter(Boolean).join(" · "));

  const destinations: Choice[] = $derived([
    {
      edit: { kind: "destinationBase", value: "ask" },
      title: tr("gui.create.output.destination.ask"),
      detail: tr("gui.create.output.destination.ask_detail"),
    },
    {
      edit: { kind: "destinationBase", value: "source_parent" },
      title: tr("gui.create.output.destination.source_parent"),
      detail: tr("gui.create.output.destination.source_parent_detail"),
    },
    {
      edit: { kind: "destinationBase", value: "default_directory" },
      title: tr("gui.create.output.destination.default_directory"),
      detail: folder ? tr("gui.create.output.destination.default_directory_detail", { folder })
        : tr("gui.create.output.destination.default_directory_missing"),
    },
  ]);
  const completions: Choice[] = $derived([
    {
      edit: { kind: "completion", value: "none" },
      title: tr("gui.create.output.completion.none"),
      detail: tr("gui.create.output.completion.none_detail"),
    },
    {
      edit: { kind: "completion", value: "reveal_output" },
      title: tr("gui.create.output.completion.reveal", { fileManager }),
      detail: tr("gui.create.output.completion.reveal_detail", { fileManager }),
    },
    {
      edit: { kind: "completion", value: "open_in_squallz" },
      title: tr("gui.create.output.completion.open"),
      detail: tr("gui.create.output.completion.open_detail"),
      reason: session.view.openCompletionDisabledReason(),
    },
  ]);
  const originals: Choice[] = $derived([
    {
      edit: { kind: "postSuccess", value: "keep_source" },
      title: tr("gui.create.output.source.keep"),
      detail: tr("gui.create.output.source.keep_detail"),
    },
    {
      edit: { kind: "postSuccess", value: "trash_source" },
      title: tr("gui.create.output.source.trash", { trash }),
      detail: tr("gui.create.output.source.trash_detail", { trash }),
      reason: session.view.trashSourceDisabledReason(),
    },
  ]);
</script>

{#snippet choices(name: string, heading: string, items: Choice[])}
  <fieldset class="create-output-fieldset" class:create-destination-field={name === "destination"} disabled={Boolean(locked)} title={locked}>
    <legend>{heading}</legend>
    <div class="create-output-options">
      {#each items as { edit, title, detail, reason } (edit.value)}
        {@const selected = state[edit.kind] === edit.value}
        {@const detailId = `${instanceId}-${name}-${edit.value}-detail`}
        <label
          class="create-output-choice"
          class:selected
          class:warning={edit.value === "trash_source"}
          class:disabled={Boolean(reason || locked)}
          title={reason || locked}
        >
          <input
            type="radio"
            name={`${instanceId}-create-${name}`}
            value={edit.value}
            checked={selected}
            disabled={Boolean(reason || locked)}
            aria-label={title}
            aria-describedby={detailId}
            onchange={() => session.edit(edit)}
          />
          <span>
            <strong>{title}</strong>
            <small id={detailId} class:create-output-dynamic-path={edit.value === "default_directory" && Boolean(folder)}>
              {reason || locked || detail}
            </small>
          </span>
        </label>
      {/each}
    </div>
  </fieldset>
{/snippet}

{#if variant === "classic"}
  <div class="classic-label">{tr("gui.create.output.destination.title")}</div>
{/if}
<section class="create-output-card" class:create-output-classic={variant === "classic"}>
  {@render choices("destination", tr("gui.create.output.destination.title"), destinations)}
  {#if !session.sources.length}
    <p class="create-destination-preview"><span>{tr("gui.create.output.preview")}</span><strong>{outputPreview}</strong></p>
  {/if}
  <details class="workspace-summary-disclosure create-completion-options">
    <summary>
      <strong>{tr("gui.create.output.completion.title")}</strong>
      <small class:warning={moveOriginals}>{completionSummary}</small>
      {#if variant === "modern"}<Icon name="chevron-down" size={16} class="create-advanced-chevron" />{/if}
    </summary>
    {@render choices("completion", tr("gui.create.output.completion.title"), completions)}
    {@render choices("source-action", tr("gui.create.output.source.title"), originals)}
    <fieldset class="create-output-fieldset" disabled={Boolean(locked)} title={locked}>
      <legend>{tr("gui.create.output.integrity.title")}</legend>
      <label
        class="create-output-choice"
        class:selected={test}
        class:disabled={Boolean(locked) || moveOriginals}
        title={moveOriginals ? integrityDetail : locked}
      >
        <input
          type="checkbox"
          name={`${instanceId}-create-integrity-test`}
          checked={test}
          disabled={Boolean(locked) || moveOriginals}
          aria-label={tr("gui.create.output.integrity.test_after_create")}
          aria-describedby={`${instanceId}-integrity-test-detail`}
          onchange={(event) => session.edit({ kind: "testAfterCreate", value: event.currentTarget.checked })}
        />
        <span>
          <strong>{tr("gui.create.output.integrity.test_after_create")}</strong>
          <small id={`${instanceId}-integrity-test-detail`}>{integrityDetail}</small>
        </span>
      </label>
    </fieldset>
  </details>
  {#if moveOriginals}
    <p class="create-output-warning" role="status">
      <Icon name="alert-triangle" size={15} />
      <span>{tr("gui.create.output.source.trash_warning", { trash })}</span>
    </p>
  {/if}
</section>
