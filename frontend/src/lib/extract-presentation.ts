import type { ExtractWorkspaceSession } from "./extract-workspace.svelte";
import type { ExtractDestinationMode } from "./extract-options-draft.svelte";
import { dirname } from "./format";
import { tFallback as tr } from "./i18n.svelte";

/** Read-only labels shared by workspace skins and the archive browser/status bar. */
export class ExtractPresentation {
  constructor(readonly session: ExtractWorkspaceSession, private readonly archiveFolder: () => string) {}
  extractPlanStatusLabel(): string {
    if (this.session.plan.phase === "empty") return tr("gui.empty.no_entries");
    if (this.session.plan.phase === "ready") return tr("gui.extract.plan_ready");
    if (this.session.plan.phase === "blocked") return tr("gui.error.disk_full.title");
    if (this.session.plan.phase === "error") return tr("gui.extract.plan_unavailable");
    if (this.session.plan.phase === "loading") return tr("gui.extract.plan_checking");
    return tr("gui.extract.plan_waiting");
  }

  extractPlanDescription(): string {
    if (!this.session.archive) return this.session.destination;
    if (this.session.needsDestination) return tr("gui.extract.choose_before_plan");
    if (this.session.plan.phase === "blocked") return this.session.spaceFailure;
    return this.session.planError || tr("gui.extract.plan_checking_body");
  }

  extractPlanLayoutLabel(): string {
    return this.session.plan.plan?.layout === "wrap_in_folder"
      ? tr("gui.extract.layout_wrapped")
      : tr("gui.extract.layout_direct");
  }

  extractDestinationFieldLabel(): string {
    return this.session.state.destinationMode === "smart"
      ? tr("gui.extract.smart_base")
      : tr("gui.extract.final_destination");
  }

  extractDestinationTitle(mode: ExtractDestinationMode): string {
    if (mode === "archive") return tr("gui.extract.archive_folder");
    if (mode === "same") return tr("gui.extract.same_folder");
    if (mode === "choose") return tr("gui.extract.choose");
    return tr("gui.extract.smart_folder");
  }

  extractDestinationDetail(mode: ExtractDestinationMode): string {
    if (!this.session.archive) return this.session.destination;
    if (mode === "same") return dirname(this.session.archive.path);
    if (mode === "choose") return this.session.state.customDest || tr("gui.extract.pick_another_folder");
    if (mode === "smart") {
      return tr("gui.extract.smart_destination_value", { base: this.session.smartBase });
    }
    return this.archiveFolder();
  }

  extractSelectionLabel(): string {
    if (!this.session.archive) return this.session.destination;
    return this.session.state.scope === "selection"
      ? tr("gui.selection.count_selected", { count: this.session.state.selection.length.toLocaleString() })
      : tr("gui.selection.all_entries");
  }

  extractActionLabel(): string {
    if (this.session.needsDestination) return tr("gui.extract.choose_destination_title");
    if (!this.session.archive) return tr("gui.extract.start");
    return this.session.state.scope === "selection"
      ? tr("gui.action.extract_selected")
      : tr("gui.action.extract_all");
  }

  extractEncodingLabel(): string {
    if (!this.session.archive) return this.session.destination;
    if (this.session.state.presetEncodingLabel) {
      return tr("gui.presets.encoding_override", { encoding: this.session.state.presetEncodingLabel.toUpperCase() });
    }
    if (this.session.archive.encoding_override) return this.session.archive.encoding_override.toUpperCase();
    if (this.session.archive.suggested_encoding) {
      return tr("gui.archive.encoding_suggested", { encoding: this.session.archive.suggested_encoding.toUpperCase() });
    }
    return tr("gui.archive.encoding_utf8_clean");
  }

  extractDestinationHint(): string {
    if (!this.session.archive) return tr("gui.archive.extract_dialog_title");
    return this.session.needsDestination ? tr("gui.extract.choose_before_plan")
      : tr("gui.extract.destination_hint", { destination: this.session.effectiveDestination });
  }

  extractStartBlockedReason(): string {
    const reason = this.session.startPrerequisite;
    if (reason) return reason;
    if (this.session.needsDestination) return "";
    if (this.session.plan.phase === "blocked") return this.session.spaceFailure;
    return this.session.plan.phase === "ready" ? "" : this.session.planError || this.session.planWait;
  }
}
