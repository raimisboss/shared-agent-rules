import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sync = join(repoRoot, "scripts", "sync.mjs");
const hook = join(repoRoot, "git-hooks", "pre-push");

function setup() {
  const root = mkdtempSync(join(tmpdir(), "shared-rules-"));
  const shared = join(root, "shared");
  mkdirSync(shared);
  writeFileSync(join(shared, "common.md"), "## Common\n\n- Work on a branch.\n");
  writeFileSync(join(shared, "extra.md"), "## Extra\n\n- Keep a changelog.\n");
  for (const name of ["app", "tool"]) mkdirSync(join(root, name, ".git"), { recursive: true });
  writeFileSync(join(root, "app", "AGENTS.md"), "# app\n\nOwn rules stay here.\n");
  const manifest = join(root, "manifest.json");
  writeFileSync(manifest, JSON.stringify({ repos: [
    { repo: "example-org/app", blocks: ["common"] },
    { repo: "example-org/tool", blocks: ["common", "extra"] },
  ] }));
  const run = (mode) => spawnSync(process.execPath, [sync, mode, "--root", root, "--manifest", manifest, "--shared", shared], { encoding: "utf8" });
  return { root, shared, run };
}

test("check reports drift, write fixes it, and a second write changes nothing", () => {
  const { root, run } = setup();
  assert.equal(run("--check").status, 1);
  assert.equal(run("--write").status, 0);
  const agents = readFileSync(join(root, "app", "AGENTS.md"), "utf8");
  assert.match(agents, /^# app\n\nOwn rules stay here\.\n/);
  assert.match(agents, /<!-- BEGIN shared-rules:common[^\n]*-->\n## Common\n\n- Work on a branch\.\n<!-- END shared-rules:common -->/);
  assert.equal(readFileSync(join(root, "tool", "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
  assert.equal(run("--check").status, 0);
  assert.equal(run("--write").status, 0);
  assert.equal(readFileSync(join(root, "app", "AGENTS.md"), "utf8"), agents);
});

test("an edit inside the markers counts as drift and is put back", () => {
  const { root, run } = setup();
  run("--write");
  const path = join(root, "app", "AGENTS.md");
  writeFileSync(path, readFileSync(path, "utf8").replace("Work on a branch.", "Push to main."));
  const result = run("--check");
  assert.equal(result.status, 1);
  assert.match(result.stdout, /DRIFT\s+example-org\/app/);
  run("--write");
  assert.match(readFileSync(path, "utf8"), /Work on a branch\./);
});

test("a block removed from the manifest is removed from the repository", () => {
  const { root, run } = setup();
  run("--write");
  const manifest = join(root, "manifest.json");
  writeFileSync(manifest, JSON.stringify({ repos: [
    { repo: "example-org/app", blocks: ["common"] },
    { repo: "example-org/tool", blocks: ["common"] },
  ] }));
  run("--write");
  assert.doesNotMatch(readFileSync(join(root, "tool", "AGENTS.md"), "utf8"), /shared-rules:extra/);
});

test("a missing repository or block is a configuration error", () => {
  const { root, shared, run } = setup();
  writeFileSync(join(root, "manifest.json"), JSON.stringify({ repos: [{ repo: "example-org/absent", blocks: ["common"] }] }));
  assert.equal(run("--check").status, 2);
  writeFileSync(join(root, "manifest.json"), JSON.stringify({ repos: [{ repo: "example-org/app", blocks: ["nope"] }] }));
  assert.equal(run("--check").status, 2);
  writeFileSync(join(root, "manifest.json"), "{ not json");
  assert.equal(run("--check").status, 2);
  for (const bad of ["{}", "null", '{"repos":[{"repo":"example-org/app"}]}', '{"repos":[{"blocks":[]}]}',
    '{"repos":[{"repo":"app","blocks":[]}]}', '{"repos":[{"repo":"example-org/app","blocks":[],"dirs":5}]}']) {
    writeFileSync(join(root, "manifest.json"), bad);
    assert.equal(run("--check").status, 2, bad);
    assert.equal(run("--write").status, 2, bad);
  }
  rmSync(join(root, "manifest.json"));
  assert.equal(run("--check").status, 2);
  assert.equal(run("--write").status, 2);
  assert.ok(existsSync(shared));
});

test("the pre-push hook blocks main and master and allows other branches", { skip: process.platform === "win32" }, () => {
  const cwd = mkdtempSync(join(tmpdir(), "hook-"));
  spawnSync("git", ["init", "-q"], { cwd });
  const push = (ref, env = {}) => spawnSync("sh", [hook, "origin", "url"], {
    cwd, encoding: "utf8", input: `refs/heads/x 1111 ${ref} 0000\n`, env: { ...process.env, ...env },
  }).status;
  assert.equal(push("refs/heads/main"), 1);
  assert.equal(push("refs/heads/master"), 1);
  assert.equal(push("refs/heads/feature"), 0);
  assert.equal(push("refs/heads/main", { ALLOW_MAIN_PUSH: "1" }), 0);
  const blocked = spawnSync("sh", [hook, "origin", "url"], { cwd, encoding: "utf8", input: "refs/heads/x 1111 refs/heads/main 0000\n" });
  assert.equal(blocked.status, 1);
  assert.doesNotMatch(blocked.stderr, /ALLOW_MAIN_PUSH/);
});
