#!/usr/bin/env node
// The plugins in this repository: what each has to hold, and its release. Needs Node and git, no packages.
//
//   node .github/scripts/plugins.mjs check [--base <git ref>]   lists what is wrong and ends with 1 when something is.
//                                                               With --base, a changed plugin also needs a higher version.
//   node .github/scripts/plugins.mjs release [--dry-run]        makes a GitHub release for each plugin whose version has none yet.
//                                                               Every release carries the zip of every plugin, so that the
//                                                               address .../releases/latest/download/<plugin>.zip always works.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;
const NAME = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const NOT_WANTED = /(^|\/)(\.gitattributes|\.DS_Store|Thumbs\.db|desktop\.ini|\.npmrc)$|(^|\/)__MACOSX\//;
const MAY_RUN = /^(?!skills\/|\.claude-plugin\/)[^/]+\/|^\.(?!mcp\.json$|claude-plugin\/)/;
const FIELDS = ["name", "displayName", "version", "description", "author", "homepage", "repository", "license", "privacyPolicyUrl", "keywords"];
const NOT_TEXT = /\.(png|jpe?g|gif|webp|woff2?|ttf|otf)$/i;
const MAX_BYTES = 256 * 1024;
const ICON = /^\.claude-plugin\/icon\.(png|jpe?g)$/i;
const MAX_ICON_BYTES = 2 * 1024 * 1024;

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const read = (root, path) => readFileSync(join(root, path), "utf8");

/** 1 when a is higher than b, -1 when it is lower, 0 when they are the same. */
export function compare(a, b) {
  const [x, y] = [a, b].map((v) => VERSION.exec(v).slice(1).map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}

export const wordsOf = (markdown) => (markdown.replace(/```[\s\S]*?```/g, " ").match(/[\p{L}\p{N}]+/gu) ?? []).length;

/** The part of a CHANGELOG.md below `## <version>`, or null. */
export function changesOf(changelog, version) {
  const parts = changelog.split(/^## /m).slice(1);
  const part = parts.find((p) => p.split("\n", 1)[0].trim() === version);
  return part ? part.slice(part.indexOf("\n") + 1).trim() || null : null;
}

function json(root, path, wrong) {
  if (!existsSync(join(root, path))) return void wrong.push(`${path} is missing`);
  try {
    return JSON.parse(read(root, path));
  } catch (error) {
    wrong.push(`${path} cannot be read: ${error.message}`);
  }
}

/** Reads one field of `path` as it stands at `ref`, or null when the file is not there. */
function versionAt(root, ref, path) {
  try {
    return JSON.parse(git(root, "show", `${ref}:${path}`)).version ?? null;
  } catch {
    return null;
  }
}

export function check(root, { base } = {}) {
  const wrong = [];
  const shop = json(root, ".claude-plugin/marketplace.json", wrong);
  if (!shop) return wrong;
  const entries = Array.isArray(shop.plugins) ? shop.plugins : [];
  if (!entries.length) wrong.push("marketplace.json lists no plugin");

  const files = git(root, "ls-files", "-s", "-z", "--", "plugins")
    .split("\0")
    .filter(Boolean)
    .map((line) => ({ mode: line.slice(0, 6), path: line.slice(line.indexOf("\t") + 1) }));
  for (const folder of new Set(files.map((f) => f.path.split("/")[1])))
    if (!entries.some((e) => e.source === `./plugins/${folder}`)) wrong.push(`plugins/${folder} is not in marketplace.json`);
  for (const [old, now] of Object.entries(shop.renames ?? {}))
    if (now !== null && !entries.some((e) => e.name === now)) wrong.push(`marketplace.json renames ${old} to ${now}, which is no plugin here`);

  for (const entry of entries) {
    const name = String(entry.name);
    const at = `plugins/${name}`;
    if (!NAME.test(name)) wrong.push(`${name}: a name has only small letters, digits and dashes`);
    if (entry.source !== `./${at}`) wrong.push(`${name}: its source has to be ./${at}`);
    const own = files.filter((f) => f.path.startsWith(`${at}/`));
    if (!own.length) {
      wrong.push(`${name}: ${at} holds no files that git knows`);
      continue;
    }
    const plugin = json(root, `${at}/.claude-plugin/plugin.json`, wrong);
    if (plugin === null) wrong.push(`${name}: plugin.json is empty`);
    if (plugin) {
      for (const field of Object.keys(plugin)) if (!FIELDS.includes(field)) wrong.push(`${name}: plugin.json may not have ${field}`);
      if (plugin.name !== name) wrong.push(`${name}: plugin.json has the name ${plugin.name}`);
      for (const field of ["displayName", "description", "license"]) if (!plugin[field]) wrong.push(`${name}: plugin.json has no ${field}`);
      if (!plugin.author?.name) wrong.push(`${name}: plugin.json has no author.name`);
      if (entry.description !== plugin.description) wrong.push(`${name}: marketplace.json and plugin.json describe it differently`);
      if (!VERSION.test(plugin.version ?? "")) wrong.push(`${name}: the version has to look like 1.2.3`);
      else {
        const changelog = existsSync(join(root, at, "CHANGELOG.md")) ? read(root, `${at}/CHANGELOG.md`) : "";
        if (!changesOf(changelog, plugin.version)) wrong.push(`${name}: CHANGELOG.md says nothing about ${plugin.version}`);
        if (base) {
          const from = git(root, "merge-base", base, "HEAD").trim();
          const before = versionAt(root, from, `${at}/.claude-plugin/plugin.json`);
          const changed = git(root, "diff", "--name-only", from, "--", at).trim();
          if (before && changed && VERSION.test(before) && compare(plugin.version, before) <= 0)
            wrong.push(`${name}: it changed, so its version has to be higher than ${before}. Installed copies update only then.`);
        }
      }
    }
    if (!existsSync(join(root, at, "LICENSE"))) wrong.push(`${name}: LICENSE is missing`);
    if (!existsSync(join(root, at, "README.md"))) wrong.push(`${name}: README.md is missing`);
    else if (wordsOf(read(root, `${at}/README.md`)) < 40) wrong.push(`${name}: README.md needs at least 40 words outside of code`);

    if (existsSync(join(root, at, ".mcp.json"))) {
      const servers = Object.entries(json(root, `${at}/.mcp.json`, wrong)?.mcpServers ?? {});
      if (!servers.length) wrong.push(`${name}: .mcp.json names no server`);
      for (const [server, settings] of servers) {
        if (settings.type !== "http" || !String(settings.url).startsWith("https://")) wrong.push(`${name}: the server ${server} has to be of the type http with an https address`);
        const more = Object.keys(settings).filter((k) => !["type", "url"].includes(k));
        if (more.length) wrong.push(`${name}: the server ${server} may have only type and url, not ${more.join(", ")}`);
      }
    }

    if (own.length > 512) wrong.push(`${name}: more than 512 files`);
    for (const { mode, path } of own) {
      if (mode === "120000" || mode === "160000") wrong.push(`${path}: a link or a submodule cannot be in a plugin`);
      else if (NOT_WANTED.test(path) || MAY_RUN.test(path.slice(at.length + 1))) wrong.push(`${path}: this file cannot be in a plugin`);
      else if (existsSync(join(root, path))) {
        const icon = ICON.test(path.slice(at.length + 1));
        if (statSync(join(root, path)).size > (icon ? MAX_ICON_BYTES : MAX_BYTES)) wrong.push(`${path}: larger than ${icon ? "2 MB" : "256 KB"}`);
        if (!NOT_TEXT.test(path) && readFileSync(join(root, path)).includes(0)) wrong.push(`${path}: only text and pictures can be in a plugin`);
      }
      const skill = /^plugins\/[^/]+\/skills\/([^/]+)\/SKILL\.md$/.exec(path);
      if (skill) {
        const head = /^---\n([\s\S]*?)\n---\n/.exec(read(root, path))?.[1] ?? "";
        if (!new RegExp(`^name: ${skill[1]}$`, "m").test(head)) wrong.push(`${path}: its name has to be ${skill[1]}`);
        if (!/^description: \S/m.test(head)) wrong.push(`${path}: it has no description`);
      }
    }
  }
  return wrong;
}

/** Packs every plugin as it stands in the commit `ref`. The files lie at the top of the zip. */
export function pack(root, out, ref = "HEAD") {
  mkdirSync(out, { recursive: true });
  return JSON.parse(git(root, "show", `${ref}:.claude-plugin/marketplace.json`)).plugins.map(({ name }) => {
    const file = join(out, `${name}.zip`);
    git(root, "archive", "--format=zip", `--output=${file}`, `${ref}:plugins/${name}`);
    return file;
  });
}

export function release(root, { dryRun = false, gh = (...args) => execFileSync("gh", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) } = {}) {
  const commit = git(root, "rev-parse", "HEAD").trim();
  // The list and not one question per tag: a question that fails for another reason must not look like "there is none".
  const there = new Set(JSON.parse(gh("release", "list", "--exclude-drafts", "--limit", "1000", "--json", "tagName")).map((r) => r.tagName));
  const out = mkdtempSync(join(tmpdir(), "plugins-"));
  const zips = pack(root, join(out, "zips"));
  const made = [];
  for (const { name } of JSON.parse(read(root, ".claude-plugin/marketplace.json")).plugins) {
    const { version, displayName } = JSON.parse(read(root, `plugins/${name}/.claude-plugin/plugin.json`));
    const tag = `${name}-v${version}`;
    if (there.has(tag)) {
      console.log(`${tag}: released already`);
      continue;
    }
    const notes = join(out, `${tag}.md`);
    writeFileSync(notes, `${changesOf(read(root, `plugins/${name}/CHANGELOG.md`), version)}\n\n**Install:** \`/plugin marketplace add codmir-labs/mcp\`, then \`/plugin install ${name}@codmir\` in Claude Code. In the Claude app, add the marketplace \`codmir-labs/mcp\`, or upload \`${name}.zip\` from below.\n`);
    if (!dryRun) gh("release", "create", tag, ...zips, "--target", commit, "--title", `${displayName} ${version}`, "--notes-file", notes, "--latest");
    console.log(`${tag}: ${dryRun ? "would be released" : "released"} from ${commit.slice(0, 10)} with ${zips.length} file(s)`);
    made.push({ tag, notes: readFileSync(notes, "utf8"), zips });
  }
  return made;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  const root = git(process.cwd(), "rev-parse", "--show-toplevel").trim();
  const base = rest.includes("--base") ? rest[rest.indexOf("--base") + 1] : undefined;
  const known = { check: ["--base", base], release: ["--dry-run"] }[command];
  if (!known || rest.some((word) => !known.includes(word)) || (rest.includes("--base") && !base)) {
    console.error("usage: plugins.mjs check [--base <git ref>] | plugins.mjs release [--dry-run]");
    process.exit(64);
  }
  const wrong = check(root, { base });
  for (const line of wrong) console.error(`✗ ${line}`);
  if (wrong.length) process.exit(1);
  if (command === "check") console.log("✓ every plugin is in order");
  else release(root, { dryRun: rest.includes("--dry-run") });
}
