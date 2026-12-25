import type { ArchiveOutputState, ArchiveOutputStage } from "./archive-output-workflow.svelte";
import type { CreatePreflightState } from "./create-preflight.svelte";
import type { CreatePlanDto } from "./ipc";
import { formatBytes } from "./format";
import { interpolate } from "./i18n.svelte";

type Translate = (key: string) => string;
type Stage = Exclude<ArchiveOutputStage, "submit">;
export type OutputChecks = Pick<ArchiveOutputState<never>,
  "phase" | "requestKind" | "cancelPending" | "current" | "issue" | "issueStage" |
  "destination" | "plan" | "workspaceDisk" | "systemTempDisk" | "destinationDisk">;
type Checks = { kind: "create"; data: CreatePreflightState } | { kind: "convert"; data: OutputChecks };
export type StepState = "pending" | "active" | "ready" | "blocked" | "cancelled";

function phaseLabel({ kind, data }: Checks, tr: Translate) {
  const { phase, current, requestKind, cancelPending } = data;
  const create = kind === "create";
  if (cancelPending) return tr(create ? "gui.create.cancelling_destination_check" : "gui.convert.preflight_cancelling");
  if (phase === "choosingDest" || phase === "submitting") {
    if (requestKind === "destination") {
      if (phase === "submitting") return tr("gui.output.rechecking");
      return tr(create ? "gui.create.checking_existing_destination" : "gui.convert.preflight_checking_output");
    }
    if (phase === "choosingDest") return current || tr("gui.output.waiting_destination");
    if (!create) return tr("gui.convert.preflight_submitting");
    return tr(data.creatingSfx ? "gui.create.submitting_sfx_job" : "gui.create.submitting_archive_job");
  }
  return tr({
    selecting: "gui.create.waiting_source_picker",
    measuring: create ? "gui.create.measuring_source_bytes" : "gui.convert.preflight_reading_archive",
    checkingTemp: create ? "gui.create.checking_temp_workspace" : "gui.convert.preflight_checking_workspace",
    checkingDest: "gui.output.checking_destination",
    reviewing: "gui.output.ready_for_review",
    ready: `gui.${kind}.preflight_ready`,
    cancelled: `gui.${kind}.preflight_cancelled`,
    blocked: `gui.${kind}.preflight_blocked`,
    idle: `gui.${kind}.preflight_pending`,
  }[phase]);
}

function stepState(data: OutputChecks, stage: Stage): StepState {
  const { phase, plan, workspaceDisk, systemTempDisk, destinationDisk } = data;
  if (data.issueStage === stage) return phase === "cancelled" ? "cancelled" : "blocked";
  if (stage === "source") {
    if (phase === "selecting" || phase === "measuring") return "active";
    return plan ? "ready" : "pending";
  }
  if (stage === "temp") {
    if (phase === "checkingTemp") return "active";
    if (!workspaceDisk) return "pending";
    return workspaceDisk.ok && (systemTempDisk?.ok ?? true) ? "ready" : "blocked";
  }
  if (phase === "choosingDest" || phase === "checkingDest"
    || (phase === "submitting" && data.requestKind === "destination")) return "active";
  if (!destinationDisk) return "pending";
  return destinationDisk.ok ? "ready" : "blocked";
}

function sourceSummary({ kind, data }: Checks, tr: Translate) {
  const { phase, plan } = data;
  if (phase === "measuring") {
    if (kind === "convert") return tr("gui.convert.preflight_archive_metadata_pending");
    return data.scanned > 0
      ? interpolate(tr("gui.create.scanning_inputs_count"), { count: data.scanned.toLocaleString() })
      : tr("gui.create.measuring_input_bytes");
  }
  if (phase === "selecting") return tr("gui.create.waiting_source_picker");
  if (!plan) return tr(kind === "create" ? "gui.create.input_estimate_pending" : "gui.convert.preflight_archive_pending");
  const measured = { size: formatBytes(plan.total_bytes), entries: plan.entries.toLocaleString() };
  if (kind === "convert") return interpolate(tr("gui.output.measured"), measured);
  return interpolate(tr("gui.create.estimate_status"), {
    ...measured, excludes: interpolate(tr("gui.create.rule_count"), { count: data.excludeCount.toLocaleString() }),
  });
}

function workspaceSummary({ workspaceDisk, systemTempDisk }: OutputChecks, state: StepState, tr: Translate) {
  if (state === "active") return tr("gui.output.workspace_checking");
  if (!workspaceDisk) return tr("gui.output.workspace_pending");
  const status = tr(state === "ready" ? "gui.output.workspace_ok" : "gui.output.workspace_blocked");
  const available = formatBytes(workspaceDisk.available_bytes);
  return systemTempDisk
    ? interpolate(tr("gui.output.workspace_split"), { status, destination: available, temporary: formatBytes(systemTempDisk.available_bytes) })
    : interpolate(tr("gui.output.space_available"), { status, available });
}

function destinationSummary({ kind, data }: Checks, tr: Translate) {
  const { phase, requestKind, destinationDisk } = data;
  if ((phase === "choosingDest" || phase === "submitting") && requestKind === "destination") {
    if (kind === "convert") return tr("gui.convert.preflight_output_checking");
    const label = phase === "choosingDest" ? "gui.create.destination_check_progress" : "gui.create.destination_recheck_progress";
    return interpolate(tr(label), { bytes: formatBytes(data.processedBytes) });
  }
  if (phase === "choosingDest") return data.current || tr("gui.output.destination_waiting");
  if (phase === "checkingDest") return tr("gui.output.destination_checking");
  if (!destinationDisk) return tr("gui.output.destination_pending");
  return interpolate(tr("gui.output.space_available"), {
    status: tr(destinationDisk.ok ? "gui.output.destination_ok" : "gui.output.destination_blocked"),
    available: formatBytes(destinationDisk.available_bytes),
  });
}

export function outputCheck(checks: Checks, id: Stage, tr: Translate) {
  const state = stepState(checks.data, id);
  const summary = checks.data.issueStage === id
    ? tr(state === "cancelled" ? "gui.output.stage_cancelled_summary" : "gui.output.stage_blocked_summary")
    : id === "source" ? sourceSummary(checks, tr)
    : id === "temp" ? workspaceSummary(checks.data, state, tr)
    : destinationSummary(checks, tr);
  return { id, state, summary, stateLabel: tr(`gui.output.stage_${state}`) };
}

export function outputPreflight(checks: Checks, tr: Translate) {
  const { kind, data } = checks;
  const { phase, current, destination, issue, cancelPending } = data;
  const step = (id: Stage, label: string, detail = "") => ({ ...outputCheck(checks, id, tr), label: tr(label), detail });
  const currentItem = current && interpolate(tr("gui.output.current"), { path: current });
  const destinationDetail = data.requestKind === "destination" && currentItem
    ? currentItem : destination && (kind === "create" ? !data.pending : data.plan && destination !== data.plan.primary_output)
      ? interpolate(tr("gui.output.destination_value"), { path: destination }) : "";
  return {
    phase, issue, actionPending: cancelPending,
    ariaLabel: tr(`gui.${kind}.preflight_status`),
    heading: tr(`gui.${kind}.preflight_heading`),
    statusLabel: phaseLabel(checks, tr),
    steps: [
      step("source", kind === "create" ? "gui.create.input_preflight" : "gui.convert.preflight_archive",
        phase === "measuring" ? currentItem : ""),
      step("temp", "gui.output.workspace"),
      step("destination", kind === "create" ? "gui.create.disk_preflight" : "gui.convert.preflight_destination", destinationDetail),
    ],
  };
}

export interface OutputReview {
  plan: CreatePlanDto;
  splitSize: number | null;
  issue: string;
  busy: boolean;
  retry: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

type Review = OutputReview & (
  | { kind: "create"; sfxLabel: string | null; sqz: boolean }
  | { kind: "convert" }
);

function layoutSummary(review: Review, tr: Translate) {
  if (review.kind === "create" && review.sfxLabel) return review.sfxLabel;
  const count = review.plan.split_volume_count_budget;
  if (review.splitSize === null || count === null) return tr("gui.output.review.single_file");
  const volumes = interpolate(tr(`gui.${review.kind}.review.numbered_volumes`), {
    count: Math.max(1, Math.trunc(count)).toLocaleString(), size: formatBytes(review.splitSize),
  });
  return review.kind === "create" && review.sqz
    ? interpolate(tr("gui.create.review.sqz_recovery_separate"), { volumes }) : volumes;
}

export function outputReview(review: Review, tr: Translate) {
  const { kind, plan, busy, retry, issue, onConfirm, onCancel } = review;
  const workspace = formatBytes(plan.workspace_budget_bytes);
  const items = [{
    id: "source",
    label: tr(kind === "create" ? "gui.create.review.inputs" : "gui.convert.review.source"),
    value: interpolate(tr("gui.output.measured"), { size: formatBytes(plan.total_bytes), entries: plan.entries.toLocaleString() }),
  }];
  if (kind === "create" && plan.deduplicated_entries > 0) {
    items.push({
      id: "overlap", label: tr("gui.create.review.overlap"),
      value: interpolate(tr("gui.create.review.overlap_value"), { count: plan.deduplicated_entries.toLocaleString() }),
    });
  }
  items.push(
    { id: "layout", label: tr("gui.output.review.layout"), value: layoutSummary(review, tr) },
    { id: "budget", label: tr("gui.output.review.output_budget"), value: formatBytes(plan.final_output_budget_bytes) },
    {
      id: "workspace", label: tr(`gui.${kind}.review.workspace`),
      value: plan.system_temp_budget_bytes > 0
        ? interpolate(tr("gui.output.review.workspace_split"), { destination: workspace, temporary: formatBytes(plan.system_temp_budget_bytes) })
        : interpolate(tr("gui.output.review.workspace_destination"), { size: workspace }),
    },
  );
  return {
    ariaLabel: tr(`gui.${kind}.review.aria`),
    eyebrow: tr("gui.output.review.eyebrow"),
    heading: tr(`gui.${kind}.review.heading`),
    description: issue || tr(`gui.${kind}.review.description`),
    outputName: plan.primary_output,
    confirmLabel: busy ? tr("gui.output.review.submitting") : tr(`gui.${kind}.review.${retry ? "retry" : "confirm"}`),
    cancelLabel: tr(`gui.${kind}.review.cancel`),
    items, busy, onConfirm, onCancel,
  };
}
