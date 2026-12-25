import { deferred } from "../../tests/async.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { englishTranslate, createTestServer } from "../../tests/runtime.mjs";
import { evaluateFunctions, readSvelteScript } from "../../tests/source.mjs";
import { settingsDto } from "../../tests/settings.mjs";
import { extractionFixture } from "../../tests/extraction.mjs";

const server = await createTestServer();
test.after(() => server.close());
const { taskReviewScreen } = await server.ssrLoadModule("/src/lib/task-model.ts");
const { SettingsSession } = await server.ssrLoadModule("/src/lib/settings-session.svelte.ts");
const fixture = await extractionFixture(server);
test.afterEach(() => fixture.dispose());
const { PreviewSession } = await server.ssrLoadModule("/src/lib/preview-session.svelte.ts");
const { RecoverySession } = await server.ssrLoadModule("/src/lib/recovery-session.svelte.ts");
const { ipc } = await server.ssrLoadModule("/src/lib/ipc.ts");
const originalPlanIpc = { planExtract: ipc.planExtract, cancelExtractPlan: ipc.cancelExtractPlan, cancelEntryPreview: ipc.cancelEntryPreview };
let planSessions = [];
let previewSessions = [];
test.beforeEach(() => {
  Object.assign(ipc, originalPlanIpc);
  ipc.cancelExtractPlan = async () => {};
  ipc.cancelEntryPreview = async () => {};
  planSessions = [];
  previewSessions = [];
});
test.afterEach(() => {
  for (const session of planSessions) session.dispose();
  for (const session of previewSessions) session.dispose();
  Object.assign(ipc, originalPlanIpc);
});

function spec(overrides = {}) {
  return { kind: "extract", path: "/original/photos.zip", dest: "/original/output",
    expected_destination: "/old/checked", expected_input_guard: "old-guard",
    selection: ["photos/", "notes.txt"], overwrite: "rename", symlinks: "skip",
    smart: true, encoding: null, password: "redacted-in-real-task", verify_sfx: false,
    best_effort: false, ...overrides };
}

function archive(path = "/original/photos.zip", id = 1, encoding = null) {
  return { id, path, source: path, name: path.split("/").at(-1), encoding_override: encoding };
}

const source = readSvelteScript(new URL("../App.svelte", import.meta.url), "App.ts");

function harness() {
  const names = ["cancelTaskReview", "reviewTask", "reviewExtractTask", "reviewConvertTask", "reviewArchiveTask", "restoreExtractTaskDraft", "finishOpenedArchive",
    "openArchivePath", "openArchiveFromDialog", "choosePaths", "dismissArchivePicker", "openExtractWorkspace",
    "cancelPasswordRequest", "submitPasswordRequest", "dismissArchivePasswordRequest",
    "isCurrentTaskPasswordPrompt", "submitTaskPasswordRequest", "cancelTaskPasswordRequest", "passwordWorkspaceSurface",
    "passwordPromptName", "passwordPromptDetail", "passwordSessionDetail", "passwordFailureDetail", "taskPasswordQuestion",
    "setScreen", "preventTaskWorkspaceNavigation", "archiveEncodingForJob"];
  const calls = [];
  const context = {
    calls, taskReviewScreen, taskWindowMode: false, currentArchive: archive(),
    screen: "browse", archiveOpenStatus: "idle", archiveOpenGeneration: 0, archivePasswordAttempt: 0,
    create: { dismiss() {}, syncContext() {} }, convertRouteHandle: null,
    archivePickerRequest: null,
    dismissArchiveAddPreparation() {}, tools: { leave() {} },
    getDialogModule: async () => ({ open: async () => null }),
    filePanel: async (_kind, open, options) => open(options), platformKind: () => "macos",
    taskReviewRequestGeneration: 0, nestedExtractDraftGeneration: 0, nestedExtractReviewFocusPending: false,
    archiveUpdateReviewFocusPending: false,
    archiveUpdateReview: { cancelSourceChoice() {} },
    batchPickerRequest: 0, nestedExtractPickerRequest: 0,
    extractReviewFocusPending: false, convertReviewFocusPending: false, createPrimaryFocusPending: false,
    classicCreateSection: "general",
    pendingArchiveTaskReview: null,
    extractDestinationPicker: null,
    selectedExtractPresetId: "old-preset", extractPresetDraftName: "Old",
    extractPresetMutationState: "saved",
    jobPasswordPrompt: null, jobConflictPrompt: null, archivePasswordPrompt: null, workspacePasswordValue: "",
    workspacePasswordSubmissionAttempted: false, standalonePasswordFocusedInput: null,
    workspacePasswordSubmissionError: null, secretStoreLabel: () => "Keychain",
    isTaskActiveState: (state) => state === "running",
    tr: englishTranslate,
    sameFilePath: (a, b) => a === b, pathBaseName: (path) => path.split("/").at(-1),
    pathDir: (path) => path.slice(0, path.lastIndexOf("/")), normalizedDefaultExtractDir: (value) => value,
    defaultExtractDest: () => "/unrelated/default/photos",
    extractArchiveRequiredReason: () => context.currentArchive ? "" : "Open an archive",
    openArchiveFirstLabel: () => "Open an archive",
    archiveSelectionBusyReason: () => "", blockSelectionScopedAction: () => false,
    selectedPaths: () => new Set(["notes.txt"]), selectedJobPaths: () => Array.from(context.selectedPaths()),
    copyOutSelectedDisabledReason: () => "Select entries before copying them out",
    archivePresetById: () => null, archivePresetDisplayName: (preset) => preset.label,
    extractSpaceFailureLabel: () => "Insufficient space", extractPlanErrorLabel: () => "Preview failed",
    showNotice: (message) => calls.push(["notice", message]),
    syncUrl() {}, tick: async () => {},
    document: { documentElement: {}, body: {}, querySelectorAll: () => [] },
    dismissTaskDialog: async () => { calls.push(["dismiss"]); },
    focusBlockingTaskIfAny: () => false, preventCreateSubmissionNavigation: () => false,
    preventConvertSubmissionNavigation: () => false,
    focusExtractReview: () => calls.push(["focus"]),
    focusConvertReview: () => calls.push(["focus-convert"]),
    isPar2Path: () => false, openPasswordPrompt: () => context.archivePasswordPrompt,
    archiveOpenError: () => null, archiveOpenFailureNotice: () => "Could not open archive",
    openArchiveStore: async (path, password, encoding) => {
      calls.push(["open", path, password, encoding]); context.currentArchive = archive(path, 2, encoding); return true;
    },
    cancelArchivePasswordPrompt: () => { context.archivePasswordPrompt = null; },
    previewSession: new PreviewSession(),
    rememberRecent() {}, recordOperation() {}, clearEntryPreviewState: () => context.previewSession.clear(), recordValidationRenderReady() {},
    submitCurrentArchiveJob: async (job) => { calls.push(["submit", job]); return true; },
    archiveTitle: () => context.currentArchive?.name, taskPasswordReady: (value) => Boolean(value),
  };
  context.recoverySession = new RecoverySession({
    read: () => ({ active: context.screen === "recovery", mode: "modern", generation: context.archiveOpenGeneration,
      archive: context.currentArchive, tasks: [], selection: [], platform: "macos", level: 6, profile: "Balanced" }),
    notice: context.showNotice,
  });
  previewSessions.push(context.recoverySession);
  Object.defineProperty(context, "previewPasswordPrompt", { get: () => context.previewSession.passwordPrompt });
  previewSessions.push(context.previewSession);
  context.settingsSession = new SettingsSession({ platform: context.platformKind, tr: context.tr, emit() {} });
  context.settingsSession.applySnapshot(settingsDto({ default_extract_dir: "/unrelated/default" }),
    context.settingsSession.captureGenerations());
  const extractOptions = fixture.install(context).options;
  extractOptions.syncArchive(context.currentArchive);
  extractOptions.acceptDestination("/unrelated/output");
  extractOptions.applyPreset({ destination: { base: "archive_parent", layout: "direct" }, existing_output: "overwrite",
    symlinks: "follow", encoding: { kind: "named", label: "gbk" }, credential: { kind: "prompt_when_needed" }, post_success: "keep_source" });

  planSessions.push(context.extraction.plan);
  const resetPlan = context.extraction.plan.reset.bind(context.extraction.plan);
  context.extraction.plan.reset = () => { calls.push(["reset"]); resetPlan(); };
  ipc.planExtract = async (...parts) => {
    calls.push(["plan", ...parts]);
    return { requested_destination: parts[2], destination: "/original/output/photos",
      input_guard: "fresh-guard", layout: "wrap_in_folder", entries: 3, files: 2, directories: 1,
      symlinks: 0, hardlinks: 0, other: 0, total_bytes: 12, estimated_conflicts: 0,
      required_free_bytes: 12300, available_bytes: 20000, space_ok: true };
  };
  return { ...evaluateFunctions(source, names, context), context, calls };
}

async function loadPreset(run, preset) {
  const original = ipc.getArchivePresets;
  ipc.getArchivePresets = async () => ({ version: 1, presets: [preset], bindings: {} });
  try { await run.context.presets.load(); } finally { ipc.getArchivePresets = original; }
}

async function withArchiveStore(run, exercise) {
  const store = await server.ssrLoadModule("/src/lib/archive.svelte.ts");
  const { ipc } = await server.ssrLoadModule("/src/lib/ipc.ts");
  const original = Object.fromEntries(["openArchive", "cancelArchiveOpen", "closeArchive", "listEntries"]
    .map((name) => [name, ipc[name]]));
  const pending = deferred();
  const started = deferred();
  const cancelled = [];
  const closed = [];
  ipc.openArchive = async (path, _password, encoding, requestId) => {
    if (path === "/unrelated.zip") return { ...archive(path), read_only: true };
    started.resolve({ path, encoding, requestId });
    return pending.promise;
  };
  ipc.listEntries = async () => ({ page: 0, total: 0, items: [] });
  ipc.cancelArchiveOpen = async (requestId) => { cancelled.push(requestId); };
  ipc.closeArchive = async (id) => { closed.push(id); };
  Object.defineProperties(run.context, {
    currentArchive: { configurable: true, get: () => store.archive() },
    archivePasswordPrompt: { configurable: true, get: () => store.openPasswordPrompt() },
  });
  run.context.openArchiveStore = store.openArchive;
  run.context.cancelPendingArchiveOpen = store.cancelPendingArchiveOpen;
  run.context.cancelArchivePasswordPrompt = store.cancelPasswordPrompt;
  run.context.archiveOpenError = store.archiveOpenError;
  try {
    assert.equal(await store.openArchive("/unrelated.zip"), true);
    await exercise({ store, ipc, pending, started, cancelled, closed });
  } finally {
    store.closeArchive();
    Object.assign(ipc, original);
  }
}

test("leaving a task review while its archive opens keeps the current workspace and releases a late handle", async () => {
  for (const kind of ["extract", "convert"]) {
    const run = harness();
    run.context.loadConvertRouteForReview = async () => ({
      canReviewTask: () => true, syncArchive() {}, restoreTaskDraft: () => { run.calls.push(["restore"]); return true; },
    });
    await withArchiveStore(run, async ({ store, pending, started, cancelled, closed }) => {
      const reviewSpec = kind === "extract" ? spec() : {
        kind, src: "/original/photos.zip", dest: "/out/photos.7z", src_encoding: null,
      };
      const reviewing = run.reviewTask({ id: 8, state: "failed", spec: reviewSpec });
      const request = await started.promise;
      assert.ok(run.context.pendingArchiveTaskReview);
      run.setScreen("create");
      pending.resolve({ ...archive(request.path, 2), read_only: true });
      await reviewing;
      assert.equal(run.context.screen, "create", "a late archive must not replace the page the user chose");
      assert.equal(store.archive().source, "/unrelated.zip");
      assert.equal(run.context.archiveOpenStatus, "idle");
      assert.equal(run.context.pendingArchiveTaskReview, null);
      assert.deepEqual(cancelled, [request.requestId]);
      assert.deepEqual(closed, [2]);
      assert.equal(run.context.extraction.state.customDest, "/unrelated/output");
      assert.equal(run.calls.some(([name]) => name === "restore" || name === "submit" || name === "notice"), false);
    });
  }
});

test("returning to the original page cannot revive a dismissed open's password or corruption response", async () => {
  for (const key of ["error.password_required", "error.corrupt_archive"]) {
    const run = harness();
    await withArchiveStore(run, async ({ store, pending, started, cancelled }) => {
      const opening = run.openArchivePath("/old.zip", "open-file");
      const request = await started.promise;
      run.setScreen("settingsGeneral");
      run.setScreen("browse");
      pending.reject({ key, params: {}, detail: "" });
      await opening;
      assert.equal(run.context.screen, "browse");
      assert.equal(store.archive().source, "/unrelated.zip");
      assert.equal(store.openPasswordPrompt(), null);
      assert.equal(store.archiveOpenError(), null);
      assert.equal(run.context.archiveOpenStatus, "idle");
      assert.deepEqual(cancelled, [request.requestId]);
      assert.equal(run.calls.some(([name]) => name === "notice"), false);
    });
  }
});

test("leaving while the first page loads releases its handle without clearing a newer open's waiting state", async () => {
  const run = harness();
  await withArchiveStore(run, async ({ store, ipc, pending, started, cancelled, closed }) => {
    const listing = deferred();
    const listingStarted = deferred();
    ipc.listEntries = async (id) => {
      if (id === 2) { listingStarted.resolve(); return listing.promise; }
      return { page: 0, total: 0, items: [] };
    };
    const reviewing = run.reviewTask({ id: 8, state: "failed", spec: spec() });
    const request = await started.promise;
    pending.resolve({ ...archive(request.path, 2), read_only: true });
    await listingStarted.promise;
    run.setScreen("settingsGeneral");
    assert.equal(run.context.archiveOpenStatus, "idle");
    assert.equal(store.archive().source, "/unrelated.zip");
    const newer = deferred();
    ipc.openArchive = () => newer.promise;
    const opening = run.openArchivePath("/newer.zip", "open-file");
    listing.resolve({ page: 0, total: 1, items: [{ path: "old.txt", entry_type: "file" }] });
    await reviewing;
    assert.equal(run.context.screen, "settingsGeneral");
    assert.equal(run.context.archiveOpenStatus, "opening");
    assert.equal(store.archive().source, "/unrelated.zip");
    assert.deepEqual(cancelled, [request.requestId]);
    assert.deepEqual(closed, [2]);
    newer.resolve({ ...archive("/newer.zip", 3), read_only: true });
    await opening;
    assert.equal(run.context.screen, "browse");
    assert.equal(run.context.archiveOpenStatus, "idle");
    assert.equal(store.archive().source, "/newer.zip");
    assert.equal(run.context.extraction.state.customDest, "/unrelated/output");
  });
});

test("a superseded archive picker cannot replace a newer open or its feedback", async () => {
  for (const outcome of ["selected", "cancelled", "failed"]) {
    const run = harness();
    const picker = deferred();
    const started = deferred();
    run.context.filePanel = () => { started.resolve(); return picker.promise; };
    const choosing = run.openArchiveFromDialog();
    await started.promise;
    const opened = deferred();
    run.context.openArchiveStore = async (path) => {
      run.calls.push(["open", path]);
      if (path === "/newer.zip") await opened.promise;
      return false;
    };
    const opening = run.openArchivePath("/newer.zip", "open-file");
    const noticeCount = run.calls.filter(([kind]) => kind === "notice").length;
    if (outcome === "failed") picker.reject(new Error("dialog unavailable"));
    else picker.resolve(outcome === "selected" ? "/older.zip" : null);
    await choosing;
    assert.deepEqual(run.calls.filter(([kind]) => kind === "open"), [["open", "/newer.zip"]]);
    assert.equal(run.calls.filter(([kind]) => kind === "notice").length, noticeCount);
    assert.equal(run.context.archiveOpenStatus, "opening", "old picker cleanup cannot finish the newer read");
    opened.resolve();
    await opening;
    assert.equal(run.context.archiveOpenStatus, "idle");
  }
});

test("navigation abandons a waiting picker even after returning to its original page", async () => {
  for (const phase of ["loading", "choosing"]) {
    const run = harness();
    const pending = deferred();
    const started = deferred();
    let dialogs = 0;
    if (phase === "loading") run.context.getDialogModule = () => { started.resolve(); return pending.promise; };
    run.context.filePanel = () => { dialogs += 1; started.resolve(); return pending.promise; };
    const choosing = run.openArchiveFromDialog();
    await started.promise;
    run.setScreen("settingsGeneral");
    assert.equal(run.context.archiveOpenStatus, "idle");
    run.setScreen("browse");
    const noticeCount = run.calls.filter(([kind]) => kind === "notice").length;
    pending.resolve(phase === "loading" ? { open: async () => "/older.zip" } : "/older.zip");
    await choosing;
    assert.equal(dialogs, phase === "loading" ? 0 : 1);
    assert.equal(run.calls.some(([kind]) => kind === "open"), false);
    assert.equal(run.calls.filter(([kind]) => kind === "notice").length, noticeCount);
    assert.equal(run.context.screen, "browse");
  }
});

test("a current archive picker preserves selection, cancellation, and failure feedback", async () => {
  for (const outcome of ["selected", "cancelled", "failed"]) {
    const run = harness();
    run.context.filePanel = async (_kind, _open, options) => {
      assert.equal(options.multiple, false);
      assert.equal(options.filters, undefined, "macOS still accepts arbitrary numbered volumes");
      if (outcome === "failed") throw new Error("dialog unavailable");
      return outcome === "selected" ? ["/chosen.zip"] : null;
    };
    await run.openArchiveFromDialog();
    assert.equal(run.context.archiveOpenStatus, "idle");
    assert.equal(run.context.archivePickerRequest, null);
    if (outcome === "selected") assert.equal(run.context.currentArchive.path, "/chosen.zip");
    else assert.equal(run.calls.at(-1)[1], englishTranslate(outcome === "cancelled"
      ? "gui.archive.open_cancelled" : "gui.dialog.unavailable"));
  }
});

test("Extract from an empty workspace opens a review without writing files or reusing a selection", async () => {
  for (const outcome of ["selected", "cancelled", "locked", "corrupt", "unreadable"]) {
    const run = harness();
    const { context, calls } = run;
    context.currentArchive = null;
    context.filePanel = async (_kind, _open, options) => {
      assert.equal(options.title, "Choose an archive to extract");
      return outcome === "cancelled" ? null : "/chosen.zip";
    };
    if (outcome === "locked") {
      const open = context.openArchiveStore;
      context.openArchiveStore = async (path, password, encoding) => {
        if (password) return open(path, password, encoding);
        context.archivePasswordPrompt = { path, encoding, wrong: false };
        return false;
      };
    } else if (outcome === "corrupt" || outcome === "unreadable") {
      context.openArchiveStore = async () => false;
      context.archiveOpenError = () => ({ key: outcome === "corrupt" ? "error.corrupt_archive" : "error.io" });
    }
    await run.openArchiveFromDialog("extract");
    if (outcome === "locked") {
      assert.equal(context.screen, "password");
      context.filePanel = async () => null;
      await run.openArchiveFromDialog("archiveInfo");
      assert.equal(context.archivePasswordPrompt.path, "/chosen.zip");
      assert.equal(context.pendingArchiveTaskReview.path, "/chosen.zip");
      context.workspacePasswordValue = "entered-password";
      await run.submitPasswordRequest();
    }
    const ready = outcome === "selected" || outcome === "locked";
    assert.equal(context.screen, ready ? "extract" : outcome === "corrupt" ? "recovery" : "browse", outcome);
    assert.equal(calls.some(([kind]) => kind === "focus"), ready);
    assert.equal(calls.some(([kind]) => kind === "submit"), false);
    assert.equal(context.pendingArchiveTaskReview, null);
    if (ready) {
      assert.equal(context.currentArchive.path, "/chosen.zip");
      assert.equal(context.extraction.options.selectionSnapshot(), null);
    }
  }
});

test("archive information opens on the chosen source, and cancellation leaves the original page intact", async () => {
  const run = harness();
  run.context.currentArchive = null;
  run.context.screen = "convert";
  await run.openArchiveFromDialog("archiveInfo");
  assert.equal(run.context.screen, "convert");
  run.context.filePanel = async () => "/details.zip";
  await run.openArchiveFromDialog("archiveInfo");
  assert.equal(run.context.currentArchive.path, "/details.zip");
  assert.equal(run.context.screen, "archiveInfo");
  assert.equal(run.context.pendingArchiveTaskReview, null);
});

test("choosing a source from conversion keeps the converter only after a successful open", async () => {
  for (const outcome of ["selected", "cancelled", "failed", "unreadable", "corrupt"]) {
    const run = harness();
    run.context.currentArchive = null;
    run.context.screen = "convert";
    run.context.filePanel = async () => {
      if (outcome === "failed") throw new Error("dialog unavailable");
      return outcome === "cancelled" ? null : "/chosen.zip";
    };
    if (["unreadable", "corrupt"].includes(outcome)) {
      run.context.openArchiveStore = async () => false;
      run.context.archiveOpenError = () => ({ key: outcome === "corrupt" ? "error.corrupt_archive" : "error.io" });
    }
    await run.openArchiveFromDialog();
    assert.equal(run.context.screen, outcome === "corrupt" ? "recovery" : "convert", outcome);
    assert.equal(run.context.pendingArchiveTaskReview, null, outcome);
    assert.equal(run.calls.some(([kind]) => kind === "focus-convert"), outcome === "selected", outcome);
    if (outcome === "selected") assert.equal(run.context.currentArchive.path, "/chosen.zip");
    else assert.equal(run.context.currentArchive, null);
  }
});

test("conversion source selection resumes after password success and drops the continuation on cancellation or failure", async () => {
  for (const outcome of ["unlocked", "cancelled", "corrupt", "unreadable"]) {
    const run = harness();
    run.context.currentArchive = null;
    run.context.screen = "convert";
    run.context.filePanel = async () => "/locked.zip";
    run.context.openArchiveStore = async () => {
      run.context.archivePasswordPrompt = { path: "/locked.zip", encoding: null, wrong: false };
      return false;
    };
    await run.openArchiveFromDialog();
    assert.equal(run.context.screen, "password");
    assert.equal(run.context.pendingArchiveTaskReview.path, "/locked.zip");
    assert.equal(run.calls.some(([kind]) => kind === "focus-convert"), false);
    if (outcome === "cancelled") {
      await run.cancelPasswordRequest();
      assert.equal(run.context.screen, "browse");
    } else {
      run.context.openArchiveStore = async () => {
        run.context.archivePasswordPrompt = null;
        if (outcome !== "unlocked") return false;
        run.context.currentArchive = archive("/locked.zip");
        return true;
      };
      run.context.archiveOpenError = () => ({ key: outcome === "corrupt" ? "error.corrupt_archive" : "error.io" });
      run.context.workspacePasswordValue = "entered-password";
      await run.submitPasswordRequest();
      assert.equal(run.context.screen, outcome === "unlocked" ? "convert" : outcome === "corrupt" ? "recovery" : "browse");
    }
    assert.equal(run.context.pendingArchiveTaskReview, null);
    assert.equal(run.context.workspacePasswordValue, "");
    assert.equal(run.calls.some(([kind]) => kind === "focus-convert"), outcome === "unlocked");
  }
});

for (const state of ["failed", "cancelled"]) {
test(`${state} extraction review restores its selection and policies instead of reusing the current draft`, async () => {
  const run = harness();
  await run.reviewTask({ id: 8, state, spec: spec() });
  await Promise.resolve();
  assert.deepEqual(Array.from(run.context.extraction.options.selectionSnapshot() ?? []), ["photos/", "notes.txt"]);
  assert.equal(run.context.extraction.destination, "/original/output");
  assert.equal(run.context.extraction.state.destinationMode, "smart");
  assert.equal(run.context.extraction.state.overwrite, "rename");
  assert.equal(run.context.extraction.state.symlinks, "skip");
  assert.equal(run.context.extraction.state.presetEncodingLabel, null);
  assert.equal(run.context.presets.selection("extract").id, null);
  assert.equal(run.context.extraction.state.touched, true);
  assert.equal(run.context.extraction.plan.plan, null);
  assert.equal(run.context.screen, "extract");
  assert.equal(run.calls.some(([name]) => name === "submit"), false);
  run.context.extraction.adoptArchive();
  assert.deepEqual(Array.from(run.context.extraction.options.selectionSnapshot()), ["photos/", "notes.txt"]);
  const capturedPlan = run.context.extraction.input;
  capturedPlan.selection.push("snapshot-only.txt");
  assert.deepEqual(Array.from(run.context.extraction.options.selectionSnapshot()), ["photos/", "notes.txt"], "plan input cannot mutate the workspace selection");
  await run.context.extraction.start();
  const submitted = run.calls.find(([name]) => name === "submit")[1];
  assert.equal(submitted.dest, "/original/output");
  assert.equal(submitted.expected_destination, "/original/output/photos");
  assert.equal(submitted.expected_input_guard, "fresh-guard");
  assert.equal(submitted.password, null);
  assert.equal(submitted.overwrite, "rename");
  assert.equal(submitted.symlinks, "skip");
  assert.deepEqual(Array.from(submitted.selection), ["photos/", "notes.txt"]);
});
}

test("review reopens the original archive with its encoding and preserves direct output and SFX verification", async () => {
  const run = harness();
  run.context.currentArchive = archive("/unrelated.zip");
  const original = spec({ path: "/original/Installer.app", smart: false, selection: null, encoding: "gbk", verify_sfx: true });
  await run.reviewTask({ id: 8, state: "failed", spec: original });
  assert.deepEqual(run.calls.find(([name]) => name === "open"), ["open", original.path, null, "gbk"]);
  assert.equal(run.context.extractView.extractEncodingLabel(), "GBK");
  assert.equal(run.context.extraction.state.destinationMode, "choose");
  assert.equal(run.context.extraction.destination, original.dest);
  assert.equal(run.context.extraction.options.selectionSnapshot(), null);
  assert.equal(run.calls.some(([name]) => name === "submit"), false);
  await run.context.extraction.start();
  const submitted = run.calls.find(([name]) => name === "submit")[1];
  assert.equal(submitted.path, original.path);
  assert.equal(submitted.encoding, "gbk");
  assert.equal(submitted.verify_sfx, true);
  assert.equal(submitted.password, null);
  assert.equal(submitted.selection, null);
  assert.equal(submitted.smart, false);
});

test("extract destination can be reselected and stale choosers cannot change or submit a newer draft", async () => {
  const fresh = () => {
    const run = harness();
    run.context.screen = "extract";
    run.context.extraction.options.applyPreset({ ...run.context.extraction.options.snapshotPreset(null),
      destination: { base: "ask", layout: "direct" } });
    return run;
  };
  const startChooser = (run, call = () => run.context.extraction.chooseDestination()) => {
    const result = deferred();
    const started = deferred();
    run.context.filePanel = async (kind, _open, options) => {
      assert.equal(kind, "extract.destination");
      started.resolve(options);
      return result.promise;
    };
    return { result, started: started.promise, work: call() };
  };
  const run = fresh();
  const options = [];
  let selected = "/folder/A";
  run.context.filePanel = async (_kind, _open, value) => { options.push(value); return selected; };
  await run.context.extraction.selectDestination("choose");
  assert.equal(run.context.extraction.state.customDest, "/folder/A");
  selected = "/folder/B";
  await run.context.extraction.selectDestination("choose");
  assert.equal(options.length, 2, "Choose must reopen the folder chooser after a destination was selected");
  assert.equal(options[1].defaultPath, "/folder/A");
  assert.equal(run.context.extraction.state.customDest, "/folder/B");
  assert.equal(run.context.extraction.state.touched, true);
  await run.context.extraction.selectDestination("smart");
  run.context.extraction.options.restoreTask(run.context.currentArchive, spec({ smart: true, dest: "/folder/B" }), () => {});
  selected = null;
  await run.context.extraction.selectDestination("choose");
  assert.equal(run.context.extraction.state.destinationMode, "smart");
  assert.equal(run.context.extraction.state.customDest, "/folder/B");
  assert.equal(run.context.extraction.options.state.smartBaseOverride, "/folder/B");
  assert.match(run.calls.at(-1)[1], /cancelled.*kept/i);
  run.context.filePanel = async () => { throw new Error("unavailable"); };
  assert.equal(await run.context.extraction.chooseDestination(), false);
  assert.equal(run.context.extraction.state.customDest, "/folder/B");
  assert.equal(run.calls.at(-1)[1], englishTranslate("gui.dialog.unavailable"));
  assert.equal(run.context.extraction.choosing, false);
  run.context.filePanel = async () => "/folder/C";
  assert.equal(await run.context.extraction.chooseDestination(), true);
  assert.equal(run.context.extraction.state.customDest, "/folder/C");

  const loading = fresh();
  const module = deferred();
  let nativeOpens = 0;
  loading.context.getDialogModule = () => module.promise;
  loading.context.filePanel = async () => { nativeOpens++; return "/late/module"; };
  const waitingForModule = loading.context.extraction.chooseDestination();
  assert.equal(loading.context.extraction.choosing, true);
  loading.setScreen("browse");
  loading.setScreen("extract");
  module.resolve({ open: async () => null });
  assert.equal(await waitingForModule, false);
  assert.equal(nativeOpens, 0, "leaving and returning must not revive the old module request");
  assert.equal(loading.context.extraction.state.customDest, "");

  const busy = fresh();
  busy.context.extraction.options.acceptDestination("/folder/A");
  const waiting = startChooser(busy);
  await waiting.started;
  assert.notEqual(busy.context.extractView.extractStartBlockedReason(), "");
  await busy.context.extraction.start();
  await busy.context.extraction.copyOut();
  assert.equal(busy.calls.some(([name]) => name === "plan" || name === "submit"), false);
  await busy.context.extraction.selectDestination("same");
  const notices = busy.calls.length;
  waiting.result.resolve("/late/mode");
  assert.equal(await waiting.work, false);
  assert.equal(busy.context.extraction.state.destinationMode, "same");
  assert.equal(busy.context.extraction.state.customDest, "/folder/A");
  assert.equal(busy.calls.length, notices, "a late chosen folder must not produce feedback");

  const preset = fresh();
  const obsolete = startChooser(preset);
  await obsolete.started;
  const owner = preset.context.extraction.choosing;
  preset.setScreen("extract");
  preset.context.presets.apply("extract", "missing");
  assert.equal(preset.restoreExtractTaskDraft(spec({ path: "/missing.zip" })), false);
  preset.context.selectedJobPaths = () => null;
  preset.openExtractWorkspace("selection");
  assert.equal(preset.context.extraction.choosing, owner, "invalid or unchanged intents must retain the chooser");
  preset.context.archivePresetById = () => ({ id: "same", kind: "extract", label: "Same folder", options: {
    destination: { layout: "direct", base: "archive_parent" }, existing_output: "skip", symlinks: "skip", encoding: { kind: "auto" },
  } });
  await loadPreset(preset, preset.context.archivePresetById());
  preset.context.presets.apply("extract", "same", false);
  const afterPreset = preset.calls.length;
  obsolete.result.reject(new Error("late failure"));
  assert.equal(await obsolete.work, false);
  assert.equal(preset.context.extraction.state.destinationMode, "same");
  assert.equal(preset.calls.length, afterPreset, "a stale failure must not replace the preset feedback");

  const scope = fresh();
  const oldScope = startChooser(scope);
  await oldScope.started;
  scope.openExtractWorkspace("selection");
  oldScope.result.resolve(null);
  const afterScope = scope.calls.length;
  assert.equal(await oldScope.work, false);
  assert.deepEqual(Array.from(scope.context.extraction.state.selection), ["notes.txt"]);
  assert.equal(scope.calls.length, afterScope, "stale cancellation must be silent");

  const replaced = fresh();
  const first = startChooser(replaced);
  await first.started;
  await replaced.context.extraction.selectDestination("same");
  const second = startChooser(replaced);
  await second.started;
  const secondOwner = replaced.context.extraction.choosing;
  first.result.resolve("/late/first");
  assert.equal(await first.work, false);
  assert.equal(replaced.context.extraction.choosing, secondOwner, "old finally must not release the newer chooser");
  second.result.resolve("/folder/newest");
  assert.equal(await second.work, true);
  assert.equal(replaced.context.extraction.state.customDest, "/folder/newest");
  assert.equal(replaced.context.extraction.choosing, false);

  for (const caller of ["start", "copyOut"]) {
    const task = fresh();
    if (caller === "copyOut") task.context.screen = "browse";
    const pending = startChooser(task, () => task.context.extraction[caller]());
    await pending.started;
    if (caller === "start") {
      assert.equal(task.restoreExtractTaskDraft(spec({ smart: false, dest: "/new/review" })), true);
    } else {
      await task.openArchivePath("/other.zip", "open-file");
      await task.openArchivePath("/original/photos.zip", "open-file");
      task.context.extraction.options.acceptDestination("/new/source");
    }
    pending.result.resolve("/late/submission");
    await pending.work;
    assert.equal(task.calls.some(([name]) => name === "plan" || name === "submit"), false,
      `${caller} must not submit after its chooser was superseded`);
    assert.notEqual(task.context.extraction.state.customDest, "/late/submission");
  }

  const copy = fresh();
  copy.context.screen = "browse";
  const changedSelection = startChooser(copy, () => copy.context.extraction.copyOut());
  await changedSelection.started;
  copy.context.selectedPaths = () => new Set(["new.txt"]);
  const beforeLateSelection = copy.calls.length;
  changedSelection.result.resolve("/folder/copied");
  await changedSelection.work;
  assert.equal(copy.calls.some(([name]) => name === "submit"), false, "copy-out must not submit an obsolete selection");
  assert.equal(copy.context.extraction.state.customDest, "");
  assert.equal(copy.calls.length, beforeLateSelection, "an obsolete selection must not produce feedback");
  const currentSelection = startChooser(copy, () => copy.context.extraction.copyOut());
  await currentSelection.started;
  currentSelection.result.resolve("/folder/current");
  await currentSelection.work;
  const submitted = copy.calls.find(([name]) => name === "submit")[1];
  assert.equal(submitted.path, "/original/photos.zip");
  assert.equal(submitted.dest, "/folder/current");
  assert.deepEqual(Array.from(submitted.selection), ["new.txt"]);
  assert.equal(submitted.expected_destination, null);
  assert.equal(submitted.expected_input_guard, null);
  assert.equal(submitted.verify_sfx, false, "copy-out does not inherit a normal extraction plan's verification");

  for (const caller of ["start", "copyOut"]) {
    for (const replaceAfterAcceptance of [false, true]) {
      const task = fresh();
      if (caller === "copyOut") task.context.screen = "browse";
      const dialogModule = deferred();
      task.context.getDialogModule = () => dialogModule.promise;
      let accepted = false;
      const notice = task.context.showNotice;
      task.context.showNotice = (message) => {
        notice(message);
        if (message !== "Extract destination selected") return;
        accepted = true;
        if (!replaceAfterAcceptance) return;
        queueMicrotask(() => {
          assert.equal(task.context.extraction.state.customDest, "/accepted");
          assert.equal(task.context.extraction.choosing, false,
            "the accepted chooser must finish before the caller resumes");
          if (caller === "start") {
            task.restoreExtractTaskDraft(spec({ smart: false, dest: "/new/draft" }));
          } else {
            task.context.currentArchive = archive("/new/source.zip", 3);
            task.context.extraction.adoptArchive();
            task.context.extraction.options.acceptDestination("/new/source-output");
          }
        });
      };
      const pending = startChooser(task, () => task.context.extraction[caller]());
      dialogModule.resolve({ open: async () => null });
      await pending.started;
      pending.result.resolve("/accepted");
      await pending.work;
      assert.equal(accepted, true, "this race must occur after the chooser accepted its destination");
      const jobs = task.calls.filter(([name]) => name === "submit");
      if (replaceAfterAcceptance) {
        assert.equal(jobs.length, 0, `${caller} must recheck its context after awaiting the accepted chooser`);
        assert.equal(task.calls.some(([name]) => name === "plan"), false);
      } else if (caller === "start") {
        assert.equal(jobs.length, 0, "choosing a destination returns to the write plan for review");
        assert.equal(task.context.extraction.input.dest, "/accepted");
        await task.context.extraction.start();
        assert.equal(task.calls.find(([name]) => name === "submit")[1].dest, "/accepted");
      } else {
        assert.equal(jobs.length, 1, "copy-out retains normal accepted submission");
        assert.equal(jobs[0][1].path, "/original/photos.zip");
        assert.equal(jobs[0][1].dest, "/accepted");
      }
    }
  }
});

test("unlocking a failed task retries the password then restores only its non-sensitive draft", async () => {
  const run = harness();
  run.context.currentArchive = archive("/unrelated.zip");
  run.context.openArchiveStore = async (path, password, encoding) => {
    if (password !== "correct") {
      run.context.archivePasswordPrompt = { path, encoding, wrong: Boolean(password) };
      return false;
    }
    run.context.currentArchive = archive(path, 2, encoding);
    run.context.archivePasswordPrompt = null;
    return true;
  };
  await run.reviewTask({ id: 8, state: "failed", spec: spec({ encoding: "gbk" }) });
  assert.equal(run.context.screen, "password");
  assert.equal(run.context.extraction.state.customDest, "/unrelated/output");
  assert.equal("password" in run.context.pendingArchiveTaskReview, false);
  assert.equal("expected_input_guard" in run.context.pendingArchiveTaskReview, false);
  assert.equal("expected_destination" in run.context.pendingArchiveTaskReview, false);
  run.context.workspacePasswordValue = "wrong";
  await run.submitPasswordRequest();
  assert.equal(run.context.screen, "password");
  assert.ok(run.context.pendingArchiveTaskReview);
  assert.equal(run.context.workspacePasswordValue, "");
  run.context.workspacePasswordValue = "correct";
  await run.submitPasswordRequest();
  assert.equal(run.context.screen, "extract");
  assert.equal(run.context.extraction.destination, "/original/output");
  assert.deepEqual(Array.from(run.context.extraction.options.selectionSnapshot()), ["photos/", "notes.txt"]);
  assert.equal(run.context.pendingArchiveTaskReview, null);
  assert.equal(run.context.workspacePasswordValue, "");
  assert.equal(run.calls.some(([name]) => name === "submit"), false);
});

test("a different decoding reopens the same archive, while a same-source reload retains the verification requirement", async () => {
  const run = harness();
  run.context.currentArchive = archive("/original/photos.zip", 1, "gbk");
  await run.reviewTask({ id: 8, state: "failed", spec: spec({ verify_sfx: true }) });
  assert.deepEqual(run.calls.find(([name]) => name === "open"), ["open", "/original/photos.zip", null, null]);
  assert.equal(run.context.extraction.options.encodingForJob(run.context.currentArchive?.encoding_override ?? null), null);
  run.context.currentArchive = archive("/original/photos.zip", 3, "shift_jis");
  run.context.extraction.adoptArchive();
  assert.equal(run.context.extraction.state.verifySfx, true);
  assert.equal(run.context.extraction.destination, "/original/output");
  assert.deepEqual(Array.from(run.context.extraction.options.selectionSnapshot()), []);
  run.context.currentArchive = archive("/another.zip", 4);
  run.context.extraction.adoptArchive();
  assert.equal(run.context.extraction.state.verifySfx, false);
  assert.equal(run.context.extraction.options.state.smartBaseOverride, null);
  run.context.currentArchive = archive("/original/photos.zip", 5);
  run.restoreExtractTaskDraft(spec({ verify_sfx: true }));
  const selection = run.context.extraction.options.selectionSnapshot();
  run.context.archivePresetById = () => ({ id: "compatible", kind: "extract", label: "Same folder", options: {
    destination: { layout: "direct", base: "archive_parent" }, existing_output: "skip", symlinks: "preserve",
    encoding: { kind: "auto" }, credential: { kind: "prompt_when_needed" }, post_success: "keep_source",
  } });
  await loadPreset(run, run.context.archivePresetById());
  run.context.presets.apply("extract", "compatible", false);
  assert.deepEqual(Array.from(run.context.extraction.options.selectionSnapshot()), Array.from(selection), "preset options do not carry a task's selection");
  assert.equal(run.context.extraction.state.verifySfx, true, "preset options do not carry a task's verification intent");
  assert.equal(run.context.extraction.state.customDest, "/original/output", "non-choose presets preserve the previously chosen path");
});

test("an archive unlock response cannot clear a password being entered for a background task", async () => {
  const run = harness();
  run.context.archivePasswordPrompt = { path: "/opening.zip", encoding: null, wrong: false };
  run.context.workspacePasswordValue = "archive-input";
  let finish;
  run.context.openArchiveStore = () => new Promise((resolve) => { finish = resolve; });
  const opening = run.submitPasswordRequest();
  run.context.jobPasswordPrompt = { id: 8, version: 12, name: "background.zip", wrong: false };
  run.context.jobPasswordValue = "task-input";
  finish(false);
  await opening;
  assert.equal(run.context.jobPasswordValue, "task-input");
  assert.equal(run.context.workspacePasswordValue, "");
});

test("overlapping task and archive or preview prompts keep their labels and answers separate", async () => {
  for (const source of ["archive", "preview"]) {
    const run = harness();
    const context = run.context;
    const answers = [];
    let previewing;
    if (source === "archive") context.archivePasswordPrompt = { path: "/opening.zip", encoding: null, wrong: true };
    else {
      const preparation = context.previewSession.beginPreparation({ outerSource: "/original/photos.zip",
        outerDisplayPath: "/original/photos.zip", entryPath: "inner.7z", virtualIndex: null }, "nested", "inner.7z");
      previewing = context.previewSession.runPreparation(preparation, { outerName: "photos.zip", innerName: "inner.7z" }, async (passwords) => {
        if (!passwords.inner) throw { key: "error.wrong_password", params: { password_scope: "inner" }, detail: "" };
        answers.push(["preview", passwords.inner]);
        return true;
      }).finally(() => context.previewSession.finishPreparation(preparation));
      await new Promise((resolve) => setImmediate(resolve));
    }
    context.jobPasswordPrompt = { id: 8, version: 12, name: "background.zip", wrong: false };
    context.jobPasswordValue = "task-input";
    context.workspacePasswordValue = "workspace-input";
    const workspace = run.passwordWorkspaceSurface("modern");
    assert.equal(workspace.name, source === "archive" ? "opening.zip" : "inner.7z");
    assert.equal(workspace.rejected, true);
    assert.match(workspace.detail, /rejected/);
    assert.equal(workspace.value, "workspace-input");
    const taskQuestion = run.taskPasswordQuestion({ id: 8, state: "running" });
    assert.equal(taskQuestion.name, "background.zip");
    assert.match(taskQuestion.detail, /waiting/);
    workspace.onValueChange("workspace-retry");
    assert.equal(context.jobPasswordValue, "task-input");
    context.openArchiveStore = async (_path, value) => { answers.push(["archive", value]); return false; };
    context.answerJobPassword = async (value) => { answers.push(["task", value]); context.jobPasswordPrompt = null; return true; };
    context.returnTaskQuestionToCenter = () => {};
    await workspace.onSubmit();
    await previewing;
    assert.deepEqual(answers, [[source, "workspace-retry"]]);
    assert.equal(context.jobPasswordValue, "task-input");
    assert.equal(context.workspacePasswordValue, "");
    workspace.onValueChange("workspace-next");
    await run.submitTaskPasswordRequest(run.context.jobPasswordPrompt);
    assert.deepEqual(answers.at(-1), ["task", "task-input"]);
    assert.equal(context.workspacePasswordValue, "workspace-next");
    assert.equal(context.jobPasswordValue, "");
  }
});

test("a dismissed task password callback cannot submit or cancel an archive password request", async () => {
  const run = harness();
  const prompt = { path: "/opening.zip", encoding: null, wrong: false };
  run.context.archivePasswordPrompt = prompt;
  run.context.workspacePasswordValue = "workspace-input";
  run.context.workspacePasswordSubmissionAttempted = true;
  run.context.screen = "password";
  await run.submitTaskPasswordRequest(run.context.jobPasswordPrompt);
  await run.cancelTaskPasswordRequest(null);
  assert.equal(run.context.archivePasswordPrompt, prompt);
  assert.equal(run.context.workspacePasswordValue, "workspace-input");
  assert.equal(run.context.workspacePasswordSubmissionAttempted, true);
  assert.equal(run.context.screen, "password");
  assert.equal(run.calls.some(([kind]) => kind === "open"), false);
});

test("stale task password actions cannot answer a newer task or a newer attempt", async () => {
  const stale = { id: 8, version: 12, name: "previous.zip", wrong: false };
  for (const next of [{ ...stale, id: 9 }, { ...stale, version: 13, wrong: true }]) {
    const run = harness();
    const answers = [];
    run.context.jobPasswordPrompt = next;
    run.context.jobPasswordValue = "new-task-input";
    run.context.answerJobPassword = async (value) => { answers.push(value); return true; };
    await run.submitTaskPasswordRequest(stale);
    await run.cancelTaskPasswordRequest(stale);
    assert.deepEqual(answers, []);
    assert.equal(run.context.jobPasswordValue, "new-task-input");
    assert.equal(run.context.jobPasswordPrompt, next);
  }
});

test("cancelling, navigating away, or opening another archive drops a pending extraction review", async () => {
  for (const action of ["cancel", "navigate", "open"]) {
    const run = harness();
    run.context.screen = "password";
    run.context.archivePasswordPrompt = { path: "/original/photos.zip", encoding: null };
    run.context.workspacePasswordValue = "old-input";
    run.context.pendingArchiveTaskReview = { path: spec().path, encoding: null, restore: () => true };
    if (action === "cancel") run.cancelPasswordRequest();
    if (action === "navigate") run.setScreen("extract");
    if (action === "open") await run.openArchivePath("/another.zip", "open-file");
    assert.equal(run.context.pendingArchiveTaskReview, null);
    assert.equal(run.context.archivePasswordPrompt, null);
    assert.equal(run.context.workspacePasswordValue, "");
    assert.equal(run.context.extraction.state.customDest, "/unrelated/output");
  }
  const run = harness();
  run.context.currentArchive = archive("/unrelated.zip");
  let finishOpen;
  let openStarted;
  const opening = new Promise((resolve) => { openStarted = resolve; });
  run.context.openArchiveStore = () => new Promise((resolve) => { finishOpen = resolve; openStarted(); });
  const reviewing = run.reviewTask({ id: 8, state: "failed", spec: spec() });
  await opening;
  assert.ok(run.context.pendingArchiveTaskReview);
  run.context.openArchiveStore = async (path) => { run.context.currentArchive = archive(path, 3); return true; };
  await run.openArchivePath("/another.zip", "open-file");
  finishOpen(true);
  await reviewing;
  assert.equal(run.context.screen, "browse");
  assert.equal(run.context.extraction.state.customDest, "/unrelated/output");
  assert.equal(run.context.pendingArchiveTaskReview, null);
});

test("failed opens and busy navigation preserve the current draft; best-effort tasks retain recovery routing", async () => {
  for (const reason of ["open-failed", "opening", "create-busy", "convert-busy"]) {
    const run = harness();
    run.context.currentArchive = archive("/unrelated.zip");
    if (reason === "open-failed") run.context.openArchiveStore = async () => false;
    if (reason === "opening") run.context.archiveOpenStatus = "opening";
    if (reason === "create-busy") run.context.preventCreateSubmissionNavigation = () => true;
    if (reason === "convert-busy") run.context.preventConvertSubmissionNavigation = () => true;
    await run.reviewTask({ id: 8, state: "failed", spec: spec() });
    assert.equal(run.context.extraction.state.customDest, "/unrelated/output");
    assert.equal(run.context.extraction.state.overwrite, "overwrite");
    assert.equal(run.context.pendingArchiveTaskReview, null);
    assert.equal(run.calls.some(([name]) => name === "submit" || name === "reset"), false);
  }
  const run = harness();
  await run.reviewTask({ id: 8, state: "failed", spec: spec({ best_effort: true }) });
  assert.equal(run.context.screen, "recovery");
  assert.equal(run.context.recoverySession.sourcePath(), "/original/photos.zip");
  assert.equal(run.context.extraction.state.customDest, "/unrelated/output");
});

test("empty or invalidated selections cannot expand to extracting all entries", async () => {
  for (const changeArchive of [false, true]) {
    const run = harness();
    await run.reviewTask({ id: 8, state: "failed", spec: spec({ selection: changeArchive ? ["photos/"] : [] }) });
    if (changeArchive) {
      run.context.currentArchive = archive("/another.zip", 3);
      run.context.extraction.adoptArchive();
    }
    assert.deepEqual(Array.from(run.context.extraction.options.selectionSnapshot()), []);
    assert.equal(run.context.extractView.extractSelectionLabel(), "0 selected");
    assert.match(run.context.extractView.extractStartBlockedReason(), /Select one or more entries/);
    await run.context.extraction.start();
    assert.equal(run.calls.some(([name]) => name === "submit" || name === "plan"), false);
  }
});

test("changing verification while rechecking the plan prevents submitting stale settings", async () => {
  for (const change of ["verifySfx", "overwrite", "symlinks"]) {
    const run = harness();
    await run.reviewTask({ id: 8, state: "failed", spec: spec({ verify_sfx: true }) });
    const input = run.context.extraction.input;
    const response = deferred();
    const entered = deferred();
    const plan = ipc.planExtract;
    ipc.planExtract = (...parts) => {
      const result = plan(...parts);
      entered.resolve();
      return response.promise.then(() => result);
    };
    const submitting = run.context.extraction.start();
    await entered.promise;
    if (change === "verifySfx") {
      run.context.extraction.options.restoreTask(run.context.currentArchive, spec({ verify_sfx: false }), () => {});
    } else if (change === "overwrite") run.context.extraction.selectPolicy({ kind: "overwrite", value: "skip" });
    else run.context.extraction.selectPolicy({ kind: "symlinks", value: "follow" });
    assert.equal(run.context.extraction.plan.matches(input), true);
    assert.equal(run.context.extraction.plan.matches(run.context.extraction.input), true);
    response.resolve();
    await submitting;
    assert.equal(run.calls.some(([name]) => name === "submit"), false);
    assert.ok(run.calls.some(([name, text]) => name === "notice" && text.includes("settings changed")));
  }
});

for (const state of ["failed", "cancelled"]) {
test(`${state} conversion review opens its source and returns to its session after password retry`, async () => {
  const run = harness();
  const conversion = { kind: "convert", src: "/old/backup.7z", dest: "/out/backup.zip",
    level: 4, src_encoding: "gbk", src_password: "old-source-password", dest_password: "old-output-password",
    encrypt_names: false, split_size: 123456789, split_mode: "native", replace_existing: true, replacement_guard: "old-guard" };
  let restored = null;
  run.context.focusConvertReview = () => run.calls.push(["focus-convert"]);
  run.context.loadConvertRouteForReview = async () => ({
    canReviewTask: () => true,
    syncArchive() {},
    restoreTaskDraft: (draft) => { restored = draft; return true; },
  });
  run.context.openArchiveStore = async (path, password, encoding) => {
    run.calls.push(["open", path, password, encoding]);
    if (password !== "correct") {
      run.context.archivePasswordPrompt = { path, encoding };
      return false;
    }
    run.context.currentArchive = archive(path, 3, encoding);
    run.context.archivePasswordPrompt = null;
    return true;
  };
  await run.reviewTask({ id: 12, state, spec: conversion });
  assert.equal(run.context.screen, "password");
  assert.equal(restored, null);
  assert.deepEqual(run.calls.find(([name]) => name === "open"), ["open", conversion.src, null, "gbk"]);
  run.context.workspacePasswordValue = "correct";
  await run.submitPasswordRequest();
  assert.equal(run.context.screen, "convert");
  assert.equal(restored.dest, conversion.dest);
  assert.equal(restored.level, 4);
  assert.equal(restored.split_size, 123456789);
  for (const key of ["src_password", "dest_password", "replace_existing", "replacement_guard"]) {
    assert.equal(key in restored, false);
  }
  assert.equal(run.context.pendingArchiveTaskReview, null);
  assert.ok(run.calls.some(([name]) => name === "focus-convert"));
  assert.equal(run.calls.some(([name]) => name === "submit"), false);
});
}

test("a locked conversion session keeps its draft and task dialog without opening another archive", async () => {
  const run = harness();
  run.context.loadConvertRouteForReview = async () => ({ canReviewTask: () => false });
  await run.reviewTask({ id: 12, state: "failed", spec: { kind: "convert", src: "/old/backup.7z" } });
  assert.equal(run.calls.length, 0);
  assert.equal(run.context.screen, "browse");
});

test("leaving a conversion review during route loading preserves the newer workspace", async () => {
  for (const action of ["navigation", "archive", "later-review"]) {
    for (const outcome of ["ready", "failed"]) {
      const run = harness();
      const loading = deferred();
      run.context.focusConvertReview = () => run.calls.push(["focus-convert"]);
      run.context.loadConvertRouteForReview = () => loading.promise;
      const pending = run.reviewTask({ id: 12, state: "failed", spec: {
        kind: "convert", src: "/old/backup.7z", dest: "/out/backup.zip", src_encoding: null,
      } });
      if (action === "navigation") {
        run.setScreen("settingsGeneral");
        run.setScreen("browse");
      }
      if (action === "archive") run.context.currentArchive = archive("/newer.zip", 9);
      if (action === "later-review") await run.reviewTask({ id: 13, state: "failed", spec: spec() });
      const screen = run.context.screen;
      const callCount = run.calls.length;
      if (outcome === "failed") loading.reject(new Error("route unavailable"));
      else loading.resolve({
        canReviewTask: () => { run.calls.push(["can-review"]); return true; },
        syncArchive: () => run.calls.push(["sync"]),
        restoreTaskDraft: () => { run.calls.push(["restore"]); return true; },
      });
      await pending;
      assert.equal(run.context.screen, screen);
      assert.equal(run.calls.length, callCount, "stale loading must not open archives, replace settings or report errors");
    }
  }
});

test("a current conversion loading failure keeps the task available for another review", async () => {
  const run = harness();
  run.context.loadConvertRouteForReview = async () => { throw new Error("route unavailable"); };
  const task = { id: 12, state: "failed", spec: {
    kind: "convert", src: "/old/backup.7z", dest: "/out/backup.zip", src_encoding: null,
  } };
  await run.reviewTask(task);
  assert.equal(run.context.screen, "browse");
  assert.equal(run.calls.length, 1);
  assert.match(run.calls[0][1], /Could not load conversion settings/);
  run.context.focusConvertReview = () => {};
  run.context.loadConvertRouteForReview = async () => ({
    canReviewTask: () => true, syncArchive() {}, restoreTaskDraft: () => true,
  });
  await run.reviewTask(task);
  assert.equal(run.context.screen, "convert");
  assert.equal(run.context.currentArchive.path, task.spec.src);
});
