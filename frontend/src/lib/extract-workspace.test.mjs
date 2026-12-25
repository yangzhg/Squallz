import assert from "node:assert/strict";
import test from "node:test";
import { createTestServer } from "../../tests/runtime.mjs";
import { deferred } from "../../tests/async.mjs";
import { extractionFixture } from "../../tests/extraction.mjs";
import { evaluateFunctions, readSvelteScript } from "../../tests/source.mjs";

const server = await createTestServer();
test.after(() => server.close());
const fixture = await extractionFixture(server);
test.afterEach(() => fixture.dispose());
const { render } = await server.ssrLoadModule("svelte/server");
const { default: Workspace } = await server.ssrLoadModule("/src/components/ExtractWorkspace.svelte");
const { loadLocale, tFallback: tr } = await server.ssrLoadModule("/src/lib/i18n.svelte.ts");
const { ipc } = await server.ssrLoadModule("/src/lib/ipc.ts");
const original = { planExtract: ipc.planExtract, cancelExtractPlan: ipc.cancelExtractPlan };
test.afterEach(() => Object.assign(ipc, original));

function harness() {
  const calls = [];
  const context = {
    currentArchive: { id: 1, source: "squallz-archive://1", path: "/Archive/outer.zip", name: "outer.zip", encoding_override: null },
    screen: "extract", selectedPaths: () => new Set(["notes.txt"]),
    getDialogModule: async () => ({ open: async () => null }),
    filePanel: (_purpose, open, options) => open(options),
    showNotice: (text) => calls.push(["notice", text]),
    submitCurrentArchiveJob: async (spec) => { calls.push(["submit", spec]); return true; },
    submitJob: async (spec) => { calls.push(["submit", spec]); return calls.length; },
  };
  const session = fixture.install(context);
  const bridge = { archiveTitle: "outer.zip", archiveLine: "/Archive/outer.zip", warning: "",
    password: "", testEnabled: true, onReady() {}, onTest() {}, onBatch() {} };
  const display = (variant) => render(Workspace, { props: {
    variant, session, view: context.extractView, presets: context.presets, bridge,
  } }).body;
  return { session, context, calls, display };
}

test("disposing extraction abandons a module load before native open and an already open picker after resolution", async () => {
  for (const loading of [false, true]) {
    const { session, context, calls } = harness();
    const waiting = deferred(), started = deferred();
    let opens = 0;
    if (loading) context.getDialogModule = () => { started.resolve(); return waiting.promise; };
    context.filePanel = () => { opens++; started.resolve(); return waiting.promise; };
    const choosing = session.chooseDestination();
    await started.promise;
    assert.equal(session.choosing, true);
    session.dispose();
    waiting.resolve(loading ? { open: async () => "/late" } : "/late");
    assert.equal(await choosing, false);
    assert.equal(opens, loading ? 0 : 1);
    assert.equal(session.state.customDest, "");
    assert.deepEqual(calls, []);
    assert.equal(await session.chooseDestination(), false);
    assert.equal(session.review.replaceSources(["/late.zip"]), false);
    assert.equal(await session.review.start("batch"), false);
    assert.equal(opens, loading ? 0 : 1, "a disposed owner cannot open another native picker");
  }
});

test("batch and nested submissions retain independent locks through navigation and settlement", async () => {
  const { session, context } = harness();
  const batch = deferred(), nested = deferred();
  context.submitJob = (spec) => spec.kind === "batch_extract" ? batch.promise : nested.promise;
  session.review.replaceSources(["/Archives/one.zip"]);
  const first = session.review.start("batch");
  session.leave();
  assert.equal(session.review.submitting("batch"), true);
  const draft = session.review.prepareNested("squallz-archive://1", "/Archive/outer.zip", "inner.zip");
  assert.equal(session.review.adoptNested(draft), true);
  const second = session.review.start("nested");
  batch.resolve(1); await first;
  assert.equal(session.review.locked("batch"), false);
  assert.equal(session.review.locked("nested"), true, "an older batch cannot unlock the inner extraction submission");
  nested.resolve(2); await second;
  assert.equal(session.review.locked("nested"), false);
});

test("late review submissions preserve accepted history without replacing the new workspace feedback", async () => {
  const { clearOperationHistory, operationHistory } = await server.ssrLoadModule("/src/lib/history.svelte.ts");
  for (const kind of ["batch", "nested"]) {
    for (const lifecycle of ["leave", "dispose"]) {
      for (const accepted of [false, true]) {
        clearOperationHistory();
        const { session, context, calls } = harness();
        context.screen = kind === "batch" ? "batch" : "nestedExtract";
        session.review.replaceSources(["/Archives/one.zip"]);
        session.review.adoptNested(session.review.prepareNested("squallz-archive://1", "/Archive/outer.zip", "inner.zip"));
        const response = deferred();
        context.submitJob = () => response.promise;
        const submission = session.review.start(kind);
        session[lifecycle]();
        context.screen = "settingsGeneral";
        context.showNotice("Current settings feedback");
        if (accepted) response.resolve(7);
        else response.reject(new Error("late service error"));
        assert.equal(await submission, accepted);
        assert.deepEqual(calls, [["notice", "Current settings feedback"]]);
        assert.equal(operationHistory().length, accepted ? 1 : 0);
        assert.equal(session.review.submitting(kind), false);
      }
    }
  }
});

test("both extract skins read one session and localized plan without exposing the opaque archive source", async () => {
  const { session, context, display } = harness();
  session.options.syncArchive(context.currentArchive);
  session.options.acceptDestination("/Exact/完整输出目录");
  session.open("selection", ["notes.txt"]);
  for (const locale of ["en-US", "zh-CN"]) {
    await loadLocale(locale);
    for (const variant of ["modern", "classic"]) {
      const body = display(variant);
      assert.ok(body.includes("/Exact/完整输出目录"));
      assert.ok(body.includes(tr("gui.extract.plan_heading")));
      assert.ok(body.includes(tr("gui.selection.count_selected", { count: 1 })));
      assert.ok(body.includes("notes.txt"));
      assert.ok(body.includes(tr("gui.action.extract_selected")));
      assert.ok(body.includes(tr("gui.action.test_archive")));
      assert.ok(body.includes(tr("gui.extract.review_batch")));
      assert.doesNotMatch(body, /squallz-archive:|gui\.extract\.|style=/);
      const destinations = body.match(/<div class="destination-grid"[\s\S]*?<\/div>/u)?.[0];
      assert.equal(destinations.match(/class="extract-destination-check"/gu)?.length, 4);
      assert.equal(destinations.match(/aria-pressed="true"/gu)?.length, 1);
    }
  }
});

test("both skins show the resolved folder, current conflict action and space blocker without exposing a stale plan", async () => {
  const { session, context, calls, display } = harness();
  session.open("all", null);
  const plan = { destination: "/Archive/outer", layout: "wrap_in_folder", space_ok: false,
    entries: 4, files: 3, directories: 1, symlinks: 0, hardlinks: 0, other: 0, estimated_conflicts: 2,
    total_bytes: 12, required_free_bytes: 8192, available_bytes: 1, input_guard: "private-guard" };
  ipc.planExtract = async () => ({ ...plan });
  await session.start();
  assert.deepEqual(calls, [["notice", context.extractView.extractStartBlockedReason()]]);
  assert.notEqual(calls[0][1], tr("gui.extract.plan_wait_before_start"));
  for (const locale of ["en-US", "zh-CN"]) {
    await loadLocale(locale);
    for (const variant of ["modern", "classic"]) {
      const body = display(variant);
      assert.match(body, /id="extract-destination-path">\/Archive\/outer<\/strong>/u);
      assert.ok(body.includes(tr("gui.extract.layout_wrapped")));
      assert.ok(body.includes(tr("gui.extract.plan_recheck_space")));
      assert.ok(body.includes(tr("gui.extract.plan_scope", { entries: 4 })));
      assert.ok(!body.includes(`${tr("gui.extract.plan_links")} 0`));
      assert.match(body, /<button [^>]*disabled[^>]*aria-describedby="extract-destination-path"/u);
      assert.doesNotMatch(body, /private-guard|squallz-archive:/u);
      for (const value of ["ask", "skip", "rename", "overwrite"]) {
        session.selectPolicy({ kind: "overwrite", value });
        const action = tr(`gui.extract.overwrite.${value}`);
        assert.ok(display(variant).includes(tr("gui.extract.plan_conflict_action", { count: 2, action })));
      }
    }
  }
  plan.space_ok = true;
  plan.available_bytes = 16384;
  session.open("selection", ["photos/"]);
  await session.retry();
  for (const variant of ["modern", "classic"]) {
    const conflict = display(variant);
    assert.doesNotMatch(conflict.match(/<button [^>]*aria-describedby="extract-destination-path"[^>]*>/u)[0], /disabled/u);
    assert.ok(conflict.includes(tr("gui.extract.plan_with_children", { entries: 4 })));
    assert.ok(conflict.includes(tr("gui.extract.plan_refresh")));
    assert.ok(conflict.includes(tr("gui.extract.plan_conflict_action", { count: 2, action: tr("gui.extract.overwrite.overwrite") })));
    assert.ok(!conflict.includes(tr("gui.extract.plan_ready")));
  }
  plan.estimated_conflicts = 0;
  session.open("selection", ["notes.txt"]);
  await session.retry();
  assert.ok(display("classic").includes(tr("gui.extract.plan_ready")));
  assert.ok(display("classic").includes(tr("gui.extract.plan_scope", { entries: 4 })),
    "multiple entries with the same file name are not directory contents");
  ipc.planExtract = async () => { throw new Error("private failure"); };
  await session.retry();
  const failed = display("classic");
  assert.ok(failed.includes(tr("gui.extract.plan_retry")));
  assert.doesNotMatch(failed, /private failure|id="extract-destination-path">\/Archive\/outer/u);
});

test("only settled extractions refresh the matching destination, once per batch of updates", async () => {
  const app = readSvelteScript(new URL("../App.svelte", import.meta.url), "App.ts");
  for (const state of ["done", "failed", "cancelled"]) {
    const { session, context } = harness();
    let id = 6;
    context.submitJob = async () => ++id;
    context.focusBlockingTaskIfAny = () => false;
    evaluateFunctions(app, ["submitCurrentArchiveJob"], context);
    session.open("all", null);
    let reads = 0;
    ipc.planExtract = async () => ({ destination: "/Archive/outer", entries: 2, space_ok: true,
      estimated_conflicts: ++reads === 1 ? 0 : 2 });
    await session.start();
    for (const active of ["queued", "running", "paused"]) {
      session.syncSubmissions([{ id: 1, state: "done" }, { id: 7, state: active }]);
      assert.equal(reads, 1);
    }
    await session.start();
    const finished = [{ id: 7, state }, { id: 8, state }];
    session.syncSubmissions(finished);
    await session.plan.request(session.input);
    assert.equal(session.plan.plan.estimated_conflicts, 2);
    session.syncSubmissions(finished);
    assert.equal(reads, 2, "a terminal snapshot already processed must not trigger a second read");
  }
});

test("late extraction results leave another archive, destination or screen alone", async () => {
  for (const change of ["archive", "destination", "screen", "dispose"]) {
    const { session, context, calls } = harness();
    session.open("all", null);
    let reads = 0;
    ipc.planExtract = async (_path, _display, dest) => {
      reads++;
      return { destination: dest, entries: 2, space_ok: true };
    };
    await session.start();
    session.trackSubmission(7, calls.find(([name]) => name === "submit")[1]);
    if (change === "archive") context.currentArchive = { ...context.currentArchive, id: 2, source: "squallz-archive://2" };
    if (change === "destination") session.options.acceptDestination("/Other");
    if (change === "screen") context.screen = "browse";
    if (change === "dispose") session.dispose();
    if (change === "archive" || change === "destination") await session.retry();
    const before = reads;
    session.syncSubmissions([{ id: 7, state: "done" }]);
    assert.equal(reads, before, change);
  }
});

test("an empty preflight explains what to change and cannot queue a no-op extraction", async () => {
  const { session, context, calls, display } = harness();
  session.open("all", null);
  ipc.planExtract = async () => ({ entries: 0, space_ok: true, destination: "/Archive" });
  await session.retry();
  assert.equal(session.plan.phase, "empty");
  for (const locale of ["en-US", "zh-CN"]) {
    await loadLocale(locale);
    assert.equal(context.extractView.extractStartBlockedReason(), tr("gui.extract.plan_empty"));
    for (const variant of ["modern", "classic"]) {
      const body = display(variant);
      assert.ok(body.includes(tr("gui.empty.no_entries")));
      assert.ok(body.includes(tr("gui.extract.plan_empty")));
      assert.ok(!body.includes(tr("gui.extract.plan_retry")));
    }
  }
  await session.start();
  assert.deepEqual(calls, [["notice", tr("gui.extract.plan_empty")]]);
});

test("retry from the keyboard keeps focus inside the plan when the button disappears", () => {
  const source = readSvelteScript(new URL("../components/ExtractPlanSummary.svelte", import.meta.url), "ExtractPlanSummary.svelte");
  const button = {};
  const outside = {};
  for (const activeElement of [button, outside]) {
    const document = { activeElement };
    const headingElement = { focus() { document.activeElement = this; } };
    let focusedWhenLoading;
    const { retry } = evaluateFunctions(source, ["retry"], {
      document, headingElement, session: { retry() { focusedWhenLoading = document.activeElement; } },
    });
    retry({ currentTarget: button });
    assert.equal(focusedWhenLoading, activeElement === button ? headingElement : outside);
  }
});

test("the Extract hint asks for a source before offering a destination", async () => {
  const { context } = harness();
  context.currentArchive = null;
  assert.equal(context.extractView.extractDestinationHint(), tr("gui.archive.extract_dialog_title"));
});

test("a cleared selection asks for entries without scanning the replacement archive", () => {
  const { session, context } = harness();
  session.open("selection", ["notes.txt"]);
  context.currentArchive = { ...context.currentArchive, id: 2, source: "/Other.zip", path: "/Other.zip" };
  session.sync();
  assert.equal(session.input, null);
  assert.equal(session.plan.phase, "idle");
  assert.equal(context.extractView.extractPlanStatus().description, tr("gui.precondition.select_before_extract"));
});

test("a literal backslash in a Unix archive name never becomes an output directory", async () => {
  const { session, context } = harness();
  const path = "/Archive/Q1\\report.zip";
  context.currentArchive = { ...context.currentArchive, path, source: path };
  session.open("all", null);
  assert.equal(session.input.dest, "/Archive");
  assert.equal(context.extractView.extractDestinationDetail("same"), "/Archive");
  await session.selectDestination("same");
  assert.equal(session.destination, "/Archive");
  assert.equal(session.review.batch.state.items[0].dest, "/Archive");
  assert.equal(session.review.prepareNested(path, path, "reports/inner.zip").dest, "/Archive");
});

test("an ask-for-folder preset plans and writes only to the folder actually chosen", async () => {
  const { session, context, calls, display } = harness();
  const checked = [];
  ipc.planExtract = async (_path, _display, dest) => {
    checked.push(dest);
    return { destination: dest, space_ok: dest !== "/default/archive", input_guard: "checked" };
  };
  session.open("all", null);
  await session.selectDestination("archive");
  await session.retry();
  assert.equal(session.plan.phase, "blocked");
  session.applyPreset({ ...session.options.snapshotPreset(null), destination: { base: "ask", layout: "direct" } });
  session.sync();
  assert.equal(session.plan.phase, "idle");
  assert.equal(session.input, null);
  assert.deepEqual(checked, ["/default/archive"]);
  for (const locale of ["en-US", "zh-CN"]) {
    await loadLocale(locale);
    for (const variant of ["modern", "classic"]) {
      const body = display(variant);
      assert.ok(body.includes(tr("gui.extract.destination_not_selected")));
      assert.ok(body.includes(tr("gui.extract.choose_before_plan")));
      assert.equal(context.extractView.extractActionLabel(), tr("gui.extract.choose_destination_title"));
      assert.equal(context.extractView.extractStartBlockedReason(), "");
    }
  }
  await session.start();
  assert.equal(session.input, null, "cancelling the picker leaves the destination undecided");
  assert.deepEqual(checked, ["/default/archive"]);
  const folder = "/Archives/$&-selected ";
  context.filePanel = async () => folder;
  await session.start();
  assert.equal(session.destination, folder);
  assert.equal(calls.some(([kind]) => kind === "submit"), false);
  session.sync();
  await session.plan.request(session.input);
  assert.deepEqual(checked, ["/default/archive", folder]);
  assert.ok(context.extractView.extractDestinationHint().includes(folder));
  let chooserDefault;
  context.filePanel = async (_purpose, _open, options) => { chooserDefault = options.defaultPath; return null; };
  await session.selectDestination("choose");
  assert.equal(chooserDefault, folder);
  await session.start();
  const jobs = calls.filter(([kind]) => kind === "submit");
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0][1].dest, folder);
  assert.equal(jobs[0][1].expected_destination, folder);
});
