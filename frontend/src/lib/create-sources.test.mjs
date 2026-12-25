import assert from "node:assert/strict";
import test from "node:test";

import { withTestServer } from "../../tests/runtime.mjs";

test("create source roots retain path identity and platform semantics", async (context) => {
  await withTestServer(async (server) => {
    const {
      createSourcePaths,
      mergeCreateSources,
    } = await server.ssrLoadModule("/src/lib/create-sources.ts");

    await context.test("deduplicates without reordering or rewriting paths", () => {
      const existing = [
        { path: "/Users/alex/Photos", kind: "folder" },
        { path: "/Users/alex/report.txt ", kind: "file" },
      ];
      const merged = mergeCreateSources(
        existing,
        [
          { path: "/Users/alex/Photos", kind: "folder" },
          { path: "/Users/alex/Photos/cover.jpg", kind: "file" },
          { path: "/Users/alex/report.txt ", kind: "file" },
        ],
        "macos",
      );

      assert.deepEqual(merged, [
        { path: "/Users/alex/Photos", kind: "folder" },
        { path: "/Users/alex/report.txt ", kind: "file" },
        { path: "/Users/alex/Photos/cover.jpg", kind: "file" },
      ]);
      assert.deepEqual(existing, [
        { path: "/Users/alex/Photos", kind: "folder" },
        { path: "/Users/alex/report.txt ", kind: "file" },
      ]);
    });

    await context.test("upgrades an unknown kind while keeping the first path spelling", () => {
      const merged = mergeCreateSources(
        [{ path: "/Users/alex/Archive", kind: "unknown" }],
        [
          { path: "/Users/alex/Archive", kind: "folder" },
          { path: "/Users/alex/Archive", kind: "file" },
        ],
        "macos",
      );

      assert.deepEqual(merged, [
        { path: "/Users/alex/Archive", kind: "folder" },
      ]);
    });

    await context.test("keeps parent and child roots as separate selections", () => {
      const merged = mergeCreateSources(
        [],
        [
          { path: "/home/alex/project", kind: "folder" },
          { path: "/home/alex/project/README.md", kind: "file" },
        ],
        "linux",
      );

      assert.deepEqual(createSourcePaths(merged), [
        "/home/alex/project",
        "/home/alex/project/README.md",
      ]);
    });

    await context.test("uses Windows slash and case equivalence", () => {
      const merged = mergeCreateSources(
        [{ path: "C:\\Users\\Alex\\Report.txt", kind: "unknown" }],
        [{ path: "c:/users/alex/report.TXT/", kind: "file" }],
        "windows",
      );

      assert.deepEqual(merged, [
        { path: "C:\\Users\\Alex\\Report.txt", kind: "file" },
      ]);
    });

    await context.test("keeps case-distinct macOS and Linux paths", () => {
      for (const platform of ["macos", "linux"]) {
        const merged = mergeCreateSources(
          [],
          [
            { path: "/Users/alex/Photo.jpg", kind: "file" },
            { path: "/Users/alex/photo.jpg", kind: "file" },
          ],
          platform,
        );
        assert.equal(merged.length, 2);
      }
    });

    await context.test("toggles and removes selections with platform-aware matching", async () => {
      const { CreateSession } = await server.ssrLoadModule("/src/lib/create-session.svelte.ts");
      const session = new CreateSession({
        platform: () => "windows", read: () => ({ screen: "create", mode: "modern" }),
        clearFocus() {}, notice() {},
      });
      session.appendSources(["C:\\Data\\one.txt", "C:\\Data\\two.txt"], "file");
      session.selectAll(true);
      assert.equal(session.isSelected("C:/DATA/ONE.txt"), true);
      session.toggleSelection("c:/data/ONE.TXT");
      assert.equal(session.selected.size, 1);
      session.removeSelected();
      assert.deepEqual(session.inputs, ["C:\\Data\\one.txt"]);
      assert.equal(session.selected.size, 0);
      session.selectAll(true);
      session.removeSource("c:/data/ONE.TXT");
      assert.deepEqual(session.inputs, []);
      assert.equal(session.selected.size, 0);
    });
  });
});
