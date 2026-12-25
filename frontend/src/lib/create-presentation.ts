import { outputProtectionControls } from "./output-options-presentation";
import { tFallback as tr } from "./i18n.svelte";
import {
  createFormats, createFormatIds, createProfileIds,
  type CreateFormatId, type CreateProfileId,
} from "./ui-model";
import { desktopBasename, desktopDirname } from "./desktop-path";
import { formatBytes } from "./format";
import { createContentPolicyLabel, createArchivePresetSummary, presetSqzInnerFormatLabel } from "./archive-option-labels";
import { archivePresetDisplayName } from "./archive-presets.svelte";
import type { CreateDraftIssue } from "./create-options-draft.svelte";
import { commonCreateSourceParent, type CreatePreflightStage, type CreatePreflightState } from "./create-preflight.svelte";
import type { CreateSourceKind } from "./create-sources";
import type { CreateCompletionAction, PostSuccessAction } from "./ipc";
import type { CreateWorkspaceVariant } from "../components/CreateWorkspace.svelte";
import type { CreateSession } from "./create-session.svelte";
type CheckStage = Exclude<CreatePreflightStage, "submit">;
type CreatePreflightStepState = "pending" | "active" | "ready" | "blocked" | "cancelled";
export type CreateOutputPreview = { name: string; location: string; path?: string };
const presetSqzInnerFormats = ["sqz", "zip", "tar", "7z", "zstd"] as const;
const labelWithDisabledReason = (label: string, reason: string) => reason ? `${label} · ${reason}` : label;

/** Derived labels and component props; all mutations stay in the shared session. */
export class CreatePresentation {
  constructor(readonly session: CreateSession) {}
  issue = (issue: CreateDraftIssue, requestedTarget?: string): string => {
    switch (issue) {
      case "options_locked": return this.optionsLockedReason();
      case "format_unavailable": return tr("gui.presets.format_unavailable");
      case "task_format_unavailable": return tr("gui.create.review.format_unavailable");
      case "task_sfx_unavailable": return tr("gui.create.review.sfx_unavailable");
      case "sfx_loading": return tr("gui.create.sfx_capability_loading");
      case "sfx_unavailable": return this.sfxUnavailableMessage();
      case "sfx_target_unavailable": return tr("gui.presets.sfx_target_unavailable").replace("{target}", requestedTarget ?? "");
      case "sfx_zip_only": return tr("gui.create.sfx_zip_only_notice");
      case "encryption_format_change": return tr("gui.create.encryption_format_change");
      case "name_encryption_format_change": return tr("gui.create.name_encryption_format_change");
      case "sfx_no_split": return tr("gui.create.sfx_no_split_notice");
      case "native_layout_unavailable": return tr("gui.create.native_layout_unavailable");
      case "trash_excluded": return tr("gui.create.output.source.trash_disabled_excludes").replace("{trash}", this.session.port.trashName());
      case "completion_sfx": return tr("gui.create.output.completion.open_disabled_sfx");
      case "completion_split": return tr("gui.create.output.completion.open_disabled_split");
      case "trash_test_required": return tr("gui.create.output.integrity.required_notice").replace("{trash}", this.session.port.trashName());
      case "custom_level_invalid": return tr("gui.create.custom_level_invalid");
      case "password_required": return tr("gui.create.password_required");
      case "confirm_password_required": return tr("gui.create.confirm_password_required");
      case "passwords_do_not_match": return tr("gui.create.passwords_do_not_match");
      case "invalid_part_size": return tr("gui.create.invalid_part_size");
      case "native_zip_part_size_limit": return tr("gui.create.native_zip_part_size_limit");
      case "sfx_requires_zip": return tr("gui.create.sfx_requires_zip");
    }
  };

  trashSourceDisabledReason = (): string => {
    return this.session.options.trashExcluded ? this.issue("trash_excluded") : "";
  };

  openCompletionDisabledReason = (): string => {
    const restriction = this.session.options.completionRestriction;
    return restriction ? this.issue(restriction === "sfx" ? "completion_sfx" : "completion_split") : "";
  };

  sfxOutputLabel = () => tr(`gui.create.sfx_${this.session.capability.target}_output`);

  sfxSummary = () => this.session.options.state.sfxEnabled
    ? tr("gui.create.sfx_summary_enabled")
    : tr("gui.create.sfx_summary_disabled");

  sfxUnavailableMessage = () => this.session.capability.status === "invalid"
    ? tr("gui.create.sfx_template_invalid")
    : tr("gui.create.sfx_template_unavailable");

  outputPreview = (): CreateOutputPreview => {
    const { options, capability, port, sources, preflight } = this.session;
    const { destinationBase, format } = options.state;
    const extension = options.outputExtension(capability.extension);
    const resolved = preflight.outputPath;
    const path = resolved ?? (destinationBase === "ask" ? this.session.suggestedOutputPath(format, extension) : null);
    if (path) {
      const folder = desktopDirname(path, port.platform());
      return { name: desktopBasename(path, port.platform()), path,
        location: resolved ? folder : tr("gui.create.output.preview_confirm", { path: folder }) };
    }
    const name = `${this.session.outputBase()}.${extension}`;
    if (destinationBase === "ask") return { name, location: tr("gui.create.output.destination.ask_detail") };
    if (destinationBase === "source_parent" && !sources.length) {
      return { name, location: tr("gui.create.output.destination.source_parent_detail") };
    }
    const folder = destinationBase === "source_parent"
      ? commonCreateSourceParent(this.session.inputs, port.platform())
      : port.read().defaultDirectory;
    if (folder) return { name, location: folder, path: this.session.joinFolder(folder, name) };
    return { name, location: destinationBase === "source_parent"
      ? tr("gui.create.output.preview_mixed_folders")
      : tr("gui.create.output.destination.default_directory_missing") };
  };

  methodLabel = (): string => {
    const { state, compressionLevel } = this.session.options;
    const method = this.formatMethod();
    if (state.format === "wim") return method;
    return tr(state.format === "sqz" ? "gui.create.method_profile" : "gui.create.method_level_profile",
      { method, level: compressionLevel, profile: this.profileLabel(state.profile) });
  };

  splitCapability = (): string => {
    return this.session.options.state.sfxEnabled
      ? tr("gui.create.sfx_no_split_capability")
      : this.formatSplit();
  };

  profileLabel = (profileId: CreateProfileId): string => {
    return tr(`gui.create.profile.${profileId}`);
  };

  profileDetail = (profileId: CreateProfileId): string => {
    return tr(`gui.create.profile.${profileId}.detail`);
  };

  formatMethod = (formatId: CreateFormatId = this.session.options.state.format): string => {
    return tr(`gui.create.format.${formatId}.method`);
  };

  formatSplit = (formatId: CreateFormatId = this.session.options.state.format): string => {
    return tr(`gui.create.format.${formatId}.split`);
  };

  formatRecovery = (formatId: CreateFormatId = this.session.options.state.format): string => {
    return tr(`gui.create.format.${formatId}.recovery`);
  };

  formatNoteFor = (formatId: CreateFormatId = this.session.options.state.format): string => {
    return tr(`gui.create.format.${formatId}.note`);
  };

  sourceKindLabel = (kind: CreateSourceKind): string => {
    if (kind === "file") return tr("gui.create.sources.kind_file");
    if (kind === "folder") return tr("gui.create.sources.kind_folder");
    return tr("gui.create.sources.kind_item");
  };

  sourcesLockedReason = (): string => {
    if (this.session.preflight.state.picker) {
      return tr("gui.create.sources.picker_open");
    }
    if (this.session.preflight.busy()) {
      return tr("gui.create.sources.locked_preflight");
    }
    if (this.session.preflight.state.pending) {
      return tr("gui.create.sources.locked_review");
    }
    return "";
  };

  startLabel = (readyLabel: string): string => {
    if (this.session.configurationPending) return tr("gui.create.preparing_settings");
    if (this.session.preflight.state.picker) return tr("gui.create.sources.adding");
    if (this.session.preflight.busy()) return tr("gui.create.checking");
    if (this.session.preflight.state.pending) return tr("gui.create.review_plan_below");
    return readyLabel;
  };

  sourcePickerLabel = (sourceKind: "files" | "folder"): string => {
    if (this.session.preflight.state.picker?.kind === sourceKind) {
      return sourceKind === "files"
        ? tr("gui.create.opening_file_picker")
        : tr("gui.create.opening_folder_picker");
    }
    return sourceKind === "files"
      ? tr("gui.action.add_files")
      : tr("gui.create.sources.add_folders");
  };

  configurationPendingMessage = (): string => {
    return tr(
      "gui.create.wait_for_initial_settings",
    );
  };

  optionsLockedReason = (): string => {
    return this.session.preflight.busy()
      ? tr("gui.create.options_locked_preflight")
      : "";
  };

  private preflightPhaseLabel(preflight: CreatePreflightState): string {
    const { phase, current, requestKind, cancelPending, creatingSfx } = preflight;
    if (phase === "choosingDest" || phase === "submitting") {
      if (requestKind === "destination") {
        if (cancelPending) return tr("gui.create.cancelling_destination_check");
        return phase === "choosingDest" ? tr("gui.create.checking_existing_destination")
          : tr("gui.create.rechecking_existing_destination");
      }
      if (current) return current;
      if (phase === "choosingDest") return tr("gui.create.waiting_destination");
      return creatingSfx ? tr("gui.create.submitting_sfx_job") : tr("gui.create.submitting_archive_job");
    }
    return tr({
      selecting: "gui.create.waiting_source_picker",
      measuring: "gui.create.measuring_source_bytes",
      checkingTemp: "gui.create.checking_temp_workspace",
      checkingDest: "gui.create.checking_destination_disk_short",
      reviewing: "gui.create.ready_for_review",
      ready: "gui.create.preflight_ready",
      cancelled: "gui.create.preflight_cancelled",
      blocked: "gui.create.preflight_blocked",
      idle: "gui.create.preflight_pending",
    }[phase]);
  }

  private preflightStepState(preflight: CreatePreflightState, stage: CheckStage): CreatePreflightStepState {
    if (preflight.issueStage === stage) {
      return preflight.phase === "cancelled" ? "cancelled" : "blocked";
    }
    if (stage === "source") {
      if (preflight.phase === "selecting" || preflight.phase === "measuring") return "active";
      if (preflight.plan && preflight.plan.entries > 0) return "ready";
      return "pending";
    }
    if (stage === "temp") {
      if (preflight.phase === "checkingTemp") return "active";
      if (preflight.workspaceDisk) {
        return preflight.workspaceDisk.ok && (preflight.systemTempDisk?.ok ?? true) ? "ready" : "blocked";
      }
      return "pending";
    }
    if (
      preflight.phase === "choosingDest"
      || preflight.phase === "checkingDest"
      || (preflight.phase === "submitting" && preflight.requestKind === "destination")
    ) return "active";
    if (preflight.destinationDisk) return preflight.destinationDisk.ok ? "ready" : "blocked";
    return "pending";
  }

  preflightCurrentDetail = ({ phase, current } = this.session.preflight.state): string =>
    phase === "measuring" && current ? tr("gui.create.scanning_current_item", { path: current }) : "";

  destinationPreflightDetail = ({ requestKind, current, destination, pending } = this.session.preflight.state): string => {
    if (requestKind === "destination" && current) return tr("gui.create.destination_check_current", { path: current });
    return destination && !pending ? tr("gui.create.destination_path_checked", { path: destination }) : "";
  };

  private preflightStageIssueSummary(preflight: CreatePreflightState, stage: CheckStage): string | null {
    if (preflight.issueStage !== stage) return null;
    return preflight.phase === "cancelled"
      ? tr("gui.create.preflight_stage_cancelled_summary")
      : tr("gui.create.preflight_stage_blocked_summary");
  }

  private preflightSteps(preflight: CreatePreflightState) {
    const step = (id: CheckStage, label: string, summary: string, detail = "") => {
      const state = this.preflightStepState(preflight, id);
      return { id, label, summary, detail, state, stateLabel: tr(`gui.create.preflight_stage_${state}`) };
    };
    return [
      step("source", tr("gui.create.input_preflight"), this.estimateStatusbar(preflight), this.preflightCurrentDetail(preflight)),
      step("temp", tr("gui.create.temp_preflight"), this.tempPreflightStatusbar(preflight)),
      step("destination", tr("gui.create.disk_preflight"), this.diskPreflightStatusbar(preflight), this.destinationPreflightDetail(preflight)),
    ];
  }

  volumePreview = (): string => {
    const splitSize = this.session.options.splitSize;
    if (splitSize === null) {
      return tr("gui.create.single_archive_summary");
    }
    const size = formatBytes(splitSize);
    const { plan } = this.session.preflight.state;
    if (!plan) {
      const nativeWim = this.session.options.state.splitMode === "native" && this.session.options.state.format === "wim";
      const key = nativeWim
        ? "gui.create.native_split_wim_summary_pending"
        : this.session.options.state.splitMode === "native"
          ? "gui.create.native_split_summary_pending"
          : "gui.create.split_summary_pending";
      return tr(key, { size });
    }
    const count = Math.max(1, Math.trunc(plan.split_volume_count_budget ?? 1));
    return tr("gui.create.volume_output_budget_guide", { size, count });
  };

  completionLabel = (action: CreateCompletionAction): string => {
    if (action === "reveal_output") return tr("gui.create.output.completion.reveal", { fileManager: this.session.port.fileManager() });
    return action === "open_in_squallz" ? tr("gui.create.output.completion.open") : tr("gui.create.output.completion.none");
  };

  sourceHandlingLabel = (action: PostSuccessAction) => action === "trash_source"
    ? tr("gui.create.output.source.trash", { trash: this.session.port.trashName() })
    : tr("gui.create.output.source.keep");

  completionSummary = (compact = false): string => {
    const { state, effectiveTestAfterCreate } = this.session.options;
    return [
      (!compact || state.completion !== "none") && this.completionLabel(state.completion),
      effectiveTestAfterCreate ? tr("gui.create.output.integrity.enabled_summary")
        : !compact && tr("gui.create.output.integrity.disabled_summary"),
      this.sourceHandlingLabel(state.postSuccess),
    ].filter(Boolean).join(" · ");
  };

  protectionSummaryLabel = (): string => {
    const { password, encryptNames, encryptionEnabled } = this.session.options.state;
    if (password) return encryptNames ? tr("gui.create.setup.password_and_names") : tr("gui.create.setup.password_on");
    return encryptionEnabled ? tr("gui.create.setup.password_required") : tr("gui.create.setup.no_password");
  };

  setupSummaryItems = (output: CreateOutputPreview) => {
    const { state } = this.session.options;
    const preset = this.session.port.presets().selected("create");
    return [
      {
        label: tr("gui.create.setup.preset"),
        value: preset ? archivePresetDisplayName(preset) : tr("gui.create.setup.custom"),
        detail: createArchivePresetSummary(this.session.options.snapshotPreset()),
      },
      {
        label: tr("gui.create.setup.artifact"),
        value: state.sfxEnabled ? this.sfxOutputLabel() : this.session.formatData.label,
        detail: state.sfxEnabled ? this.sfxSummary() : this.methodLabel(),
      },
      {
        label: tr("gui.create.setup.destination"),
        value: output.path ?? `${output.name} · ${output.location}`,
        detail: this.completionSummary(),
      },
      {
        label: tr("gui.create.setup.protection"),
        value: this.protectionSummaryLabel(),
        detail: tr("gui.create.setup.volume_and_content",
          { volumes: this.volumePreview(), content: createContentPolicyLabel(state.contentPolicy) }),
      },
    ];
  };

  private planLayoutSummary({ pending, plan }: CreatePreflightState): string {
    if (!pending || !plan) return "";
    if (pending.creatingSfx) return pending.artifactLabel;
    const count = plan.split_volume_count_budget;
    if (pending.splitSize !== null && count !== null) {
      const volumeSummary = tr("gui.create.review.numbered_volumes")
        .replace("{count}", Math.max(1, Math.trunc(count)).toLocaleString());
      return pending.format === "sqz"
        ? tr("gui.create.review.sqz_recovery_separate")
          .replace("{volumes}", volumeSummary)
        : volumeSummary;
    }
    return tr("gui.create.review.single_file");
  }

  private planReviewItems(preflight: CreatePreflightState) {
    const { plan } = preflight;
    if (!plan) return [];
    const workspace = plan.system_temp_budget_bytes > 0
      ? tr("gui.create.review.workspace_split")
        .replace("{destination}", formatBytes(plan.workspace_budget_bytes))
        .replace("{temporary}", formatBytes(plan.system_temp_budget_bytes))
      : tr("gui.create.review.workspace_destination")
        .replace("{size}", formatBytes(plan.workspace_budget_bytes));
    return [
      {
        id: "inputs",
        label: tr("gui.create.review.inputs"),
        value: tr("gui.create.review.input_value")
          .replace("{size}", formatBytes(plan.total_bytes))
          .replace("{entries}", plan.entries.toLocaleString()),
      },
      ...(plan.deduplicated_entries > 0
        ? [{
            id: "overlap",
            label: tr("gui.create.review.overlap"),
            value: tr(
              "gui.create.review.overlap_value",
            ).replace("{count}", plan.deduplicated_entries.toLocaleString()),
          }]
        : []),
      {
        id: "layout",
        label: tr("gui.create.review.layout"),
        value: this.planLayoutSummary(preflight),
      },
      {
        id: "budget",
        label: tr("gui.create.review.output_budget"),
        value: formatBytes(plan.final_output_budget_bytes),
      },
      {
        id: "workspace",
        label: tr("gui.create.review.workspace"),
        value: workspace,
      },
    ];
  }

  choices = () => {
    const state = this.session.options.state;
    const locked = this.optionsLockedReason();
    function choice(id: string, label: string, selected: string, onSelect: () => void, reason = locked, hint = "") {
      return {
        id, label, onSelect, selected: selected === id, disabled: Boolean(reason),
        title: reason || hint, ariaLabel: labelWithDisabledReason(label, reason),
      };
    }
    return {
      profiles: createProfileIds.map((id) =>
        choice(id, this.profileLabel(id), state.profile, () => this.session.chooseProfile(id))),
      formats: createFormatIds.map((id) =>
        choice(id, createFormats[id].label, state.format, () => this.session.chooseFormat(id),
          locked || (state.sfxEnabled && id !== "zip" ? tr("gui.create.sfx_zip_only") : ""), this.formatNoteFor(id))),
      payloads: state.format === "sqz" ? presetSqzInnerFormats.map((id) =>
        choice(id, presetSqzInnerFormatLabel(id), state.sqzInnerFormat,
          () => this.session.edit({ kind: "sqzInnerFormat", value: id }))) : [],
    };
  };

  protectionOptions = (variant: CreateWorkspaceVariant) => {
    const { state, passwordIssue, splitIssue, nativeSplitKind } = this.session.options;
    return {
      variant, tr, nativeSplitKind,
      classicSplitSectionId: variant === "classic" ? "classic-create-volumes" : undefined,
      ...outputProtectionControls(state, this.session.edit, tr,
        passwordIssue ? this.issue(passwordIssue) : "", splitIssue ? this.issue(splitIssue) : ""),
      splitDisabled: state.sfxEnabled,
      splitCapability: this.splitCapability(),
      splitSummary: this.volumePreview(),
      disabled: this.session.preflight.busy(),
      disabledReason: this.optionsLockedReason(),
    };
  };

  preflightStatus = (variant: CreateWorkspaceVariant) => {
    const preflight = this.session.preflight.state;
    const { phase, cancelPending, issue } = preflight;
    return {
      variant, phase, issue,
      ariaLabel: tr("gui.create.preflight_status"),
      heading: tr("gui.create.preflight_heading"),
      statusLabel: this.preflightPhaseLabel(preflight),
      lockMessage: this.optionsLockedReason(),
      actionLabel: this.session.destinationCancellable(preflight)
        ? tr(cancelPending ? "gui.create.cancelling_destination_check" : "gui.create.cancel_destination_check")
        : "",
      actionPending: cancelPending,
      steps: this.preflightSteps(preflight),
      onAction: () => void this.session.preflight.cancelDestination(),
    };
  };

  review = (variant: CreateWorkspaceVariant) => {
    const preflight = this.session.preflight.state;
    const { plan, pending, issue, phase } = preflight;
    if (!pending || !plan) return null;
    return {
      variant,
      ariaLabel: tr("gui.create.review.aria"),
      eyebrow: tr("gui.create.review.eyebrow"),
      heading: tr("gui.create.review.heading"),
      description: issue || tr("gui.create.review.description"),
      outputName: plan.primary_output,
      items: this.planReviewItems(preflight),
      confirmLabel: this.planConfirmLabel(preflight),
      cancelLabel: tr("gui.create.review.cancel"),
      busy: phase === "submitting",
      onConfirm: () => void this.session.confirm(),
      onCancel: this.session.cancelReview,
    };
  };

  estimateStatusbar = (preflight = this.session.preflight.state): string => {
    const interrupted = this.preflightStageIssueSummary(preflight, "source");
    if (interrupted) return interrupted;
    if (preflight.phase === "selecting") return tr("gui.create.waiting_source_picker");
    if (preflight.phase === "measuring") {
      return preflight.scanned > 0
        ? tr("gui.create.scanning_inputs_count").replace("{count}", preflight.scanned.toLocaleString())
        : tr("gui.create.measuring_input_bytes");
    }
    if (preflight.phase === "blocked" && preflight.plan?.entries === 0) return tr("gui.create.no_entries_after_excludes");
    if (!preflight.plan) return tr("gui.create.input_estimate_pending");
    return tr("gui.create.estimate_status")
      .replace("{size}", formatBytes(preflight.plan.total_bytes))
      .replace("{entries}", preflight.plan.entries.toLocaleString())
      .replace(
        "{excludes}",
        tr("gui.create.rule_count").replace("{count}", preflight.excludeCount.toLocaleString()),
      );
  };

  diskPreflightStatusbar = (preflight = this.session.preflight.state): string => {
    const interrupted = this.preflightStageIssueSummary(preflight, "destination");
    if (interrupted) return interrupted;
    if (preflight.phase === "choosingDest") {
      if (preflight.requestKind === "destination") {
        return tr("gui.create.destination_check_progress")
          .replace("{bytes}", formatBytes(preflight.processedBytes));
      }
      return preflight.current
        || tr("gui.create.waiting_destination_picker");
    }
    if (preflight.phase === "submitting" && preflight.requestKind === "destination") {
      return tr("gui.create.destination_recheck_progress")
        .replace("{bytes}", formatBytes(preflight.processedBytes));
    }
    if (preflight.phase === "checkingDest") return tr("gui.create.checking_destination_disk");
    if (!preflight.destinationDisk) return tr("gui.create.destination_disk_pending");
    return tr("gui.create.disk_status_available")
      .replace("{status}", preflight.destinationDisk.ok ? tr("gui.create.disk_ok") : tr("gui.create.disk_blocked"))
      .replace("{available}", formatBytes(preflight.destinationDisk.available_bytes));
  };

  tempPreflightStatusbar = (preflight = this.session.preflight.state): string => {
    const interrupted = this.preflightStageIssueSummary(preflight, "temp");
    if (interrupted) return interrupted;
    if (preflight.phase === "checkingTemp") return tr("gui.create.checking_temporary_space");
    if (!preflight.workspaceDisk) return tr("gui.create.temp_preflight_pending");
    if (preflight.systemTempDisk) {
      const ok = preflight.workspaceDisk.ok && preflight.systemTempDisk.ok;
      return tr("gui.create.temp_status_destination_and_system")
        .replace("{status}", ok ? tr("gui.create.temp_ok") : tr("gui.create.temp_blocked"))
        .replace("{destination}", formatBytes(preflight.workspaceDisk.available_bytes))
        .replace("{temporary}", formatBytes(preflight.systemTempDisk.available_bytes));
    }
    return tr("gui.create.temp_status_available")
      .replace("{status}", preflight.workspaceDisk.ok ? tr("gui.create.temp_ok") : tr("gui.create.temp_blocked"))
      .replace("{available}", formatBytes(preflight.workspaceDisk.available_bytes));
  };

  private planConfirmLabel({ phase, issueStage }: CreatePreflightState): string {
    if (phase === "submitting") {
      return tr("gui.create.review.submitting");
    }
    if (issueStage === "submit" || issueStage === "destination") {
      return tr("gui.create.review.retry");
    }
    return tr("gui.create.review.confirm");
  }

  sourcesAdded = (result: { added: number; total: number }): void => {
    this.session.port.notice(
      result.added > 0
        ? tr("gui.create.sources.added")
          .replace("{added}", result.added.toLocaleString())
          .replace("{total}", result.total.toLocaleString())
        : tr("gui.create.sources.already_added"),
    );
  };
}
