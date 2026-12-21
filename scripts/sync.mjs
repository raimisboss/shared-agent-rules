#!/usr/bin/env node
// Copy shared agent rules from this repository into each repository's AGENTS.md.
//
//   node scripts/sync.mjs --check            report drift, change nothing
//   node scripts/sync.mjs --write            update the local clones (you commit and open a pull request in each)
//   --root <dir>                             folder that holds the clones (default: the parent of this repository)
//   --manifest <file>, --shared <dir>        use another manifest or shared folder (used by the tests)
//
// One way only: this repository -> your repositories. Each shared block sits between
// <!-- BEGIN shared-rules:NAME ... --> and <!-- END shared-rules:NAME --> markers.
// Never edit inside the markers; edit shared/NAME.md here instead.
// Exit codes: 0 in sync, 1 drift found, 2 configuration error or a repository not found.
// Standard library only, no network access.

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const write = args.includes("--write");
const check = args.includes("--check");
const rootIndex = args.indexOf("--root");
const root = rootIndex >= 0 ? resolve(args[rootIndex + 1] ?? "") : resolve(here, "..");

if (write === check) {
  console.error("Usage: node scripts/sync.mjs --check | --write [--root <dir>] [--manifest <file>] [--shared <dir>]");
  process.exit(2);
}

const manifestIndex = args.indexOf("--manifest");
const manifestPath = manifestIndex >= 0 ? resolve(args[manifestIndex + 1] ?? "") : join(here, "manifest.json");
const sharedIndex = args.indexOf("--shared");
const sharedDir = sharedIndex >= 0 ? resolve(args[sharedIndex + 1] ?? "") : join(here, "shared");
let manifest;
try {
  manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
} catch (err) {
  console.error(`Can't read the manifest ${manifestPath}: ${err.message}`);
  process.exit(2);
}
if (!Array.isArray(manifest?.repos) || manifest.repos.some((e) => !e || typeof e.repo !== "string" || !/^[^/\s]+\/[^/\s]+$/.test(e.repo) || !Array.isArray(e.blocks) || (e.dirs !== undefined && (!Array.isArray(e.dirs) || e.dirs.some((d) => typeof d !== "string"))))) {
  console.error(`The manifest ${manifestPath} needs a "repos" list, each entry with a "repo" name in owner/name form, a "blocks" list and, optionally, a "dirs" list of folder names.`);
  process.exit(2);
}
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function region(name, body) {
  return (
    `<!-- BEGIN shared-rules:${name} (generated from shared/${name}.md in your shared rules repository; edit it there and run scripts/sync.mjs) -->\n` +
    body.trim() +
    `\n<!-- END shared-rules:${name} -->`
  );
}

function applyBlock(text, name, body) {
  const wanted = region(name, body);
  const pattern = new RegExp(
    `<!-- BEGIN shared-rules:${escape(name)}[^\\n]*-->[\\s\\S]*?<!-- END shared-rules:${escape(name)} -->`
  );
  if (pattern.test(text)) return text.replace(pattern, () => wanted);
  return text.replace(/\s*$/, "") + "\n\n" + wanted + "\n";
}

function findRepo(entry) {
  const name = entry.repo.split("/")[1];
  for (const dir of entry.dirs ?? [name]) {
    const path = join(root, dir);
    if (existsSync(join(path, ".git")) || existsSync(join(path, "AGENTS.md"))) return path;
  }
  return null;
}

const byName = new Map(manifest.repos.map((e) => [e.repo, e]));
let drift = 0;
let errors = 0;

for (const entry of manifest.repos) {
  const path = findRepo(entry);
  if (!path) {
    console.log(`MISSING  ${entry.repo}: no clone under ${root}`);
    errors++;
    continue;
  }
  const problems = [];

  const agentsPath = join(path, "AGENTS.md");
  const before = existsSync(agentsPath) ? readFileSync(agentsPath, "utf8") : "";
  let after = before;
  for (const block of entry.blocks ?? []) {
    const source = join(sharedDir, `${block}.md`);
    if (!existsSync(source)) {
      console.log(`ERROR    ${entry.repo}: shared/${block}.md does not exist`);
      errors++;
      continue;
    }
    after = applyBlock(after, block, readFileSync(source, "utf8"));
  }
  // Remove generated blocks this repository no longer lists (for example after two blocks are merged).
  const listed = new Set(entry.blocks ?? []);
  after = after.replace(
    /\n*<!-- BEGIN shared-rules:([\w-]+)[^\n]*-->[\s\S]*?<!-- END shared-rules:\1 -->\n?/g,
    (match, name) => (listed.has(name) ? match : "\n")
  ).replace(/\n{3,}(?=<!-- BEGIN shared-rules:)/g, "\n\n");
  if (after !== before) {
    problems.push("AGENTS.md shared blocks differ");
    if (write) writeFileSync(agentsPath, after);
  }

  for (const file of entry.files ?? []) {
    const [srcRepo, srcPath] = file.from.split(":");
    const srcEntry = byName.get(srcRepo) ?? { repo: srcRepo };
    const srcDir = findRepo(srcEntry);
    if (!srcDir || !existsSync(join(srcDir, srcPath))) {
      console.log(`MISSING  ${entry.repo}: source ${file.from} not found under ${root}`);
      errors++;
      continue;
    }
    const wanted = readFileSync(join(srcDir, srcPath), "utf8");
    const target = join(path, file.to);
    const current = existsSync(target) ? readFileSync(target, "utf8") : null;
    if (current !== wanted) {
      problems.push(`${file.to} differs from ${file.from}`);
      if (write) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, wanted);
      }
    }
  }

  if (entry.claudeMd !== "custom") {
    const claudePath = join(path, "CLAUDE.md");
    if (!existsSync(claudePath)) {
      problems.push("CLAUDE.md missing");
      if (write) writeFileSync(claudePath, "@AGENTS.md\n");
    } else if (!/^@(\.\/)?AGENTS\.md\s*$/m.test(readFileSync(claudePath, "utf8"))) {
      console.log(`WARN     ${entry.repo}: CLAUDE.md does not import @AGENTS.md (not changed automatically)`);
    }
  }

  if (problems.length) {
    drift++;
    console.log(`${write ? "UPDATED " : "DRIFT   "} ${entry.repo}: ${problems.join("; ")}`);
    if (write && entry.afterWrite) console.log(`         then run in ${path}: ${entry.afterWrite}`);
  } else {
    console.log(`OK       ${entry.repo}`);
  }
}

if (errors) process.exit(2);
if (check && drift) process.exit(1);
process.exit(0);
