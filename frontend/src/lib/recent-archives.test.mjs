import assert from "node:assert/strict";
import test from "node:test";
import { withTestServer } from "../../tests/runtime.mjs";

async function recentStore(t, server) {
  const archive = await server.ssrLoadModule("/src/lib/archive.svelte.ts");
  const { toasts, removeToastByKey } = await server.ssrLoadModule("/src/lib/toasts.svelte.ts");
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const data = new Map();
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  t.after(() => {
    removeToastByKey("recent-save");
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  return { ...archive, toasts, data, storage };
}

test("recent archives tolerate unavailable storage and retain literal paths", t => withTestServer(async server => {
  const { recentFiles, rememberRecent, toasts, data } = await recentStore(t, server);
  data.set("squallz.recent", "{}");
  assert.deepEqual(recentFiles(), []);
  data.set("squallz.recent", JSON.stringify([null, "/A ", "/A ", "", "/B", "/C", "/D", "/E", "/F"]));
  assert.deepEqual(recentFiles(), ["/A ", "/B", "/C", "/D", "/E"]);
  rememberRecent("/D");
  assert.deepEqual(JSON.parse(data.get("squallz.recent")), ["/D", "/A ", "/B", "/C", "/E"]);
  Object.defineProperty(globalThis, "localStorage", { get() { throw new Error("Storage unavailable"); } });
  rememberRecent("/G");
  assert.equal(toasts().at(-1)?.title, "Archive opened. Could not save it to recent files.");
}));

test("recent edits preserve the newest spelling, distinct paths and unrelated storage", t => withTestServer(async server => {
  const { data, recentFiles, rememberRecent, forgetRecent, clearRecent, toasts } = await recentStore(t, server);
  const first = "C:/Work/A.zip";
  const alias = "c:\\work\\a.zip";
  const other = "C:/Other/A.zip";
  data.set("squallz.recent", JSON.stringify([first, alias, other]));
  data.set("squallz.operationHistory.v1", "untouched");
  assert.deepEqual(recentFiles("windows"), [first, other]);
  rememberRecent(alias, "windows");
  assert.deepEqual(recentFiles("windows"), [alias, other]);
  forgetRecent(first, "windows");
  assert.deepEqual(recentFiles("windows"), [other]);
  assert.equal(toasts().at(-1)?.kind, "success");
  clearRecent();
  assert.deepEqual([...data], [["squallz.operationHistory.v1", "untouched"]]);
  assert.deepEqual(recentFiles("windows"), []);
  assert.equal(toasts().at(-1)?.kind, "success");
  for (const path of ["/work/A.zip", "/work/a.zip", "/work/a.zip "]) rememberRecent(path, "linux");
  forgetRecent("/work/a.zip", "linux");
  assert.deepEqual(recentFiles("linux"), ["/work/a.zip ", "/work/A.zip"]);
}));

test("storage failures keep existing records and never report removal as successful", t => withTestServer(async server => {
  const { storage, data, rememberRecent, forgetRecent, clearRecent, toasts } = await recentStore(t, server);
  const stored = JSON.stringify(["/A.zip", "/B.zip"]);
  data.set("squallz.recent", stored);
  const fail = () => { throw new Error("Storage unavailable"); };
  const getItem = storage.getItem;
  storage.getItem = fail;
  rememberRecent("/C.zip");
  assert.equal(data.get("squallz.recent"), stored);
  forgetRecent("/A.zip", "macos");
  assert.equal(data.get("squallz.recent"), stored);
  assert.equal(toasts().at(-1)?.kind, "warning");
  storage.getItem = getItem;
  storage.setItem = fail;
  storage.removeItem = fail;
  for (const action of [() => forgetRecent("/A.zip", "macos"), clearRecent]) {
    const previous = toasts().at(-1)?.id;
    action();
    assert.notEqual(toasts().at(-1)?.id, previous);
    assert.equal(toasts().at(-1)?.kind, "warning");
    assert.equal(data.get("squallz.recent"), stored);
  }
}));

test("the current archive appears once and returning to it is distinct from reopening a file", () => withTestServer(async server => {
  const { render } = await server.ssrLoadModule("svelte/server");
  const { default: Recent } = await server.ssrLoadModule("/src/components/RecentWorkspace.svelte");
  const props = {
    current: { path: "C:/Work/Saved.zip", name: "Saved.zip" },
    paths: ["c:\\work\\saved.zip", "C:/Backups/Saved.zip"],
    platform: "windows", canOpen: true, opening: false,
    onOpen() {}, onReopen() {}, onReturn() {}, onForget() {}, async onClear() {},
  };
  const { body } = render(Recent, { props });
  assert.equal((body.match(/class="recent-file-copy"/gu) ?? []).length, 2);
  assert.match(body, /Back to current archive/u);
  assert.equal((body.match(/class="recent-forget"/gu) ?? []).length, 2);
  assert.match(body, /C:\/Backups\/Saved\.zip/u);
  assert.doesNotMatch(body, /c:\\work/u);
  const cleared = render(Recent, { props: { ...props, paths: [] } }).body;
  assert.match(cleared, /Back to current archive/u);
  assert.doesNotMatch(cleared, /recent-forget|recent-clear|Backups/u);
}));

test("home separates same-named files by folder, including literal path characters", () => withTestServer(async server => {
  const { render } = await server.ssrLoadModule("svelte/server");
  const { default: Recent } = await server.ssrLoadModule("/src/components/RecentWorkspace.svelte");
  const props = {
    compact: true, current: null, platform: "linux", canOpen: false, opening: true,
    onOpen() {}, onReopen() {}, onReturn() {}, onForget() {}, async onClear() {},
  };
  const home = paths => render(Recent, { props: { ...props, paths } }).body;
  assert.doesNotMatch(home([]), /<section|<button/u);
  const html = home(["/June/$&{name}.zip", "/July/$&{name}.zip"]);
  assert.equal((html.match(/<strong>\$&amp;\{name\}\.zip<\/strong>/gu) ?? []).length, 2);
  assert.match(html, /<small>\/June<\/small>/u);
  assert.match(html, /<small>\/July<\/small>/u);
  assert.match(html, /Remove “\/July\/\$&amp;\{name\}\.zip” from Recent/u);
  assert.equal((html.match(/<button[^>]*disabled/gu) ?? []).length, 5);
}));
