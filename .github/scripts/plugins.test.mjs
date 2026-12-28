import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { changesOf, check, compare, pack, release, wordsOf } from "./plugins.mjs";

const here = join(dirname(fileURLToPath(import.meta.url)), "../..");
const git = (root, ...args) =>
  execFileSync("git", ["-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });

/** A made-up repository with one plugin in order, on a branch that stands on `main`. */
function repository() {
  const root = mkdtempSync(join(tmpdir(), "plugins-test-"));
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" || Buffer.isBuffer(text) ? text : JSON.stringify(text));
  };
  const about = "Says hello.";
  put(".claude-plugin/marketplace.json", { name: "shop", owner: { name: "Us" }, plugins: [{ name: "hello", description: about, source: "./plugins/hello" }], renames: { hi: "hello", gone: null } });
  put("plugins/hello/.claude-plugin/plugin.json", { name: "hello", displayName: "Hello", version: "1.2.3", description: about, author: { name: "Us" }, license: "MIT" });
  put("plugins/hello/.mcp.json", { mcpServers: { hello: { type: "http", url: "https://hello.example/" } } });
  put("plugins/hello/README.md", `# Hello\n\n${"word ".repeat(45)}\n`);
  put("plugins/hello/LICENSE", "MIT\n");
  put("plugins/hello/CHANGELOG.md", "# Changes\n\n## 1.2.3\n\n- It says hello.\n\n## 1.0.0\n\n- First.\n");
  put("plugins/hello/skills/greet/SKILL.md", "---\nname: greet\ndescription: Greets.\n---\n\n# Greet\n");
  git(root, "init", "-q", "-b", "main");
  const save = (message = "change") => (git(root, "add", "-A"), git(root, "commit", "-q", "--allow-empty", "-m", message));
  save("first");
  git(root, "checkout", "-q", "-b", "work");
  return { root, put, save, edit: (path, change) => put(path, change(JSON.parse(readFileSync(join(root, path), "utf8")))) };
}

test("this repository is in order", () => assert.deepEqual(check(here), []));

test("a repository in order has nothing wrong, also against its base", () => {
  const { root } = repository();
  assert.deepEqual(check(root), []);
  assert.deepEqual(check(root, { base: "main" }), []);
});

test("an icon may be larger than other files, and a picture may hold any bytes", () => {
  const r = repository();
  r.put("plugins/hello/.claude-plugin/icon.png", Buffer.alloc(300 * 1024));
  r.put("plugins/hello/small.png", Buffer.from([0, 1, 2]));
  r.save();
  assert.deepEqual(check(r.root), []);
});

const PLUGIN = "plugins/hello/.claude-plugin/plugin.json";
const SHOP = ".claude-plugin/marketplace.json";
const faults = [
  ["no marketplace", (r) => rmSync(join(r.root, SHOP)), /marketplace\.json is missing/],
  ["a marketplace that is no JSON", (r) => r.put(SHOP, "{"), /marketplace\.json cannot be read/],
  ["no plugin in it", (r) => r.edit(SHOP, (s) => ({ ...s, plugins: [], renames: {} })), /lists no plugin/],
  ["a folder nobody lists", (r) => r.put("plugins/other/README.md", "x"), /plugins\/other is not in marketplace\.json/],
  ["a rename to a plugin that is not there", (r) => r.edit(SHOP, (s) => ({ ...s, renames: { a: "b" } })), /renames a to b/],
  ["another source", (r) => r.edit(SHOP, (s) => ({ ...s, plugins: [{ ...s.plugins[0], source: "./elsewhere" }] })), /its source has to be/],
  ["a listed plugin without files", (r) => r.edit(SHOP, (s) => ({ ...s, plugins: [...s.plugins, { name: "two", source: "./plugins/two" }] })), /plugins\/two holds no files/],
  ["a name with capitals", (r) => r.edit(SHOP, (s) => ({ ...s, plugins: [{ ...s.plugins[0], name: "Hello" }] })), /only small letters/],
  ["no manifest", (r) => rmSync(join(r.root, PLUGIN)), /plugin\.json is missing/],
  ["another name in the manifest", (r) => r.edit(PLUGIN, (p) => ({ ...p, name: "hullo" })), /has the name hullo/],
  ["no shown name", (r) => r.edit(PLUGIN, ({ displayName, ...p }) => p), /no displayName/],
  ["no license named", (r) => r.edit(PLUGIN, ({ license, ...p }) => p), /no license/],
  ["no author", (r) => r.edit(PLUGIN, ({ author, ...p }) => p), /no author\.name/],
  ["two descriptions", (r) => r.edit(PLUGIN, (p) => ({ ...p, description: "Other." })), /describe it differently/],
  ["a version of two numbers", (r) => r.edit(PLUGIN, (p) => ({ ...p, version: "1.2" })), /has to look like 1\.2\.3/],
  ["a version without changes", (r) => r.edit(PLUGIN, (p) => ({ ...p, version: "1.3.0" })), /says nothing about 1\.3\.0/],
  ["an empty part in the changes", (r) => r.put("plugins/hello/CHANGELOG.md", "## 1.2.3\n\n## 1.0.0\n\n- First.\n"), /says nothing about 1\.2\.3/],
  ["no LICENSE", (r) => rmSync(join(r.root, "plugins/hello/LICENSE")), /LICENSE is missing/],
  ["no README", (r) => rmSync(join(r.root, "plugins/hello/README.md")), /README\.md is missing/],
  ["a README of code", (r) => r.put("plugins/hello/README.md", `# Hello\n\n\`\`\`\n${"word ".repeat(60)}\n\`\`\`\n`), /at least 40 words/],
  ["no server in .mcp.json", (r) => r.put("plugins/hello/.mcp.json", { mcpServers: {} }), /names no server/],
  ["a server without https", (r) => r.put("plugins/hello/.mcp.json", { mcpServers: { h: { type: "http", url: "http://hello.example/" } } }), /with an https address/],
  ["a server that is a program", (r) => r.put("plugins/hello/.mcp.json", { mcpServers: { h: { command: "node", args: ["x.js"] } } }), /has to be of the type http/],
  ["a server with a header", (r) => r.put("plugins/hello/.mcp.json", { mcpServers: { h: { type: "http", url: "https://hello.example/", headers: { a: "b" } } } }), /may have only type and url, not headers/],
  ["a file that rewrites others", (r) => r.put("plugins/hello/.gitattributes", "* text\n"), /\.gitattributes: this file cannot/],
  ["a file of the system", (r) => r.put("plugins/hello/skills/.DS_Store", "x"), /\.DS_Store: this file cannot/],
  ["a large file", (r) => r.put("plugins/hello/big.md", "x".repeat(256 * 1024 + 1)), /larger than 256 KB/],
  ["a large picture", (r) => r.put("plugins/hello/picture.png", Buffer.alloc(256 * 1024 + 1)), /picture\.png: larger than 256 KB/],
  ["a very large icon", (r) => r.put("plugins/hello/.claude-plugin/icon.png", Buffer.alloc(2 * 1024 * 1024 + 1)), /icon\.png: larger than 2 MB/],
  ["a program", (r) => r.put("plugins/hello/tool", Buffer.from([1, 0, 2])), /only text and pictures/],
  ["a link", (r) => symlinkSync("README.md", join(r.root, "plugins/hello/LINK.md")), /LINK\.md: a link/],
  ["a skill with another name", (r) => r.put("plugins/hello/skills/greet/SKILL.md", "---\nname: wave\ndescription: Waves.\n---\n"), /its name has to be greet/],
  ["a skill without a description", (r) => r.put("plugins/hello/skills/greet/SKILL.md", "---\nname: greet\n---\n"), /it has no description/],
];
for (const [name, change, expected] of faults)
  test(`finds ${name}`, () => {
    const r = repository();
    change(r);
    r.save();
    const wrong = check(r.root).join("\n");
    assert.match(wrong, expected);
  });

test("a changed plugin needs a higher version, and nothing else does", () => {
  const r = repository();
  r.put("README.md", "outside of the plugin\n");
  r.save();
  assert.deepEqual(check(r.root, { base: "main" }), []);

  r.put("plugins/hello/skills/greet/SKILL.md", "---\nname: greet\ndescription: Greets better.\n---\n");
  r.save();
  assert.match(check(r.root, { base: "main" }).join(), /has to be higher than 1\.2\.3/);

  const at = (version) => {
    r.edit(PLUGIN, (p) => ({ ...p, version }));
    r.put("plugins/hello/CHANGELOG.md", `## ${version}\n\n- It greets better.\n`);
    r.save();
  };
  at("1.2.2");
  assert.match(check(r.root, { base: "main" }).join(), /has to be higher than 1\.2\.3/);
  at("1.10.0");
  assert.deepEqual(check(r.root, { base: "main" }), []);

  // What main did meanwhile is not a change of this branch.
  git(r.root, "checkout", "-q", "main");
  r.edit(PLUGIN, (p) => ({ ...p, version: "1.11.0" }));
  r.save();
  git(r.root, "checkout", "-q", "work");
  assert.deepEqual(check(r.root, { base: "main" }), []);
});

test("a new plugin needs no higher version", () => {
  const r = repository();
  cpSync(join(r.root, "plugins/hello"), join(r.root, "plugins/two"), { recursive: true });
  r.edit("plugins/two/.claude-plugin/plugin.json", (p) => ({ ...p, name: "two", version: "0.1.0" }));
  r.put("plugins/two/CHANGELOG.md", "## 0.1.0\n\n- First.\n");
  r.edit(SHOP, (s) => ({ ...s, plugins: [...s.plugins, { ...s.plugins[0], name: "two", source: "./plugins/two" }] }));
  r.save();
  assert.deepEqual(check(r.root, { base: "main" }), []);
});

test("versions, words and changes are read right", () => {
  assert.deepEqual([compare("1.10.0", "1.9.9"), compare("1.0.0", "1.0.0"), compare("0.9.0", "1.0.0")], [1, 0, -1]);
  assert.equal(wordsOf("One two.\n```\nnot counted\n```\nthree"), 3);
  assert.equal(changesOf("# C\n\n## 1.2.30\n\n- no\n\n## 1.2.3\n\n- yes\n", "1.2.3"), "- yes");
  assert.equal(changesOf("# C\n", "1.2.3"), null);
});

test("the zip holds the plugin's files at its top, as the commit has them", () => {
  const r = repository();
  r.put("plugins/hello/not-saved.md", "x");
  const [file] = pack(r.root, mkdtempSync(join(tmpdir(), "zip-")));
  const names = readFileSync(file, "latin1");
  assert.ok(file.endsWith("hello.zip"));
  for (const name of [".claude-plugin/plugin.json", ".mcp.json", "skills/greet/SKILL.md", "README.md", "LICENSE"]) assert.ok(names.includes(name), name);
  assert.ok(!names.includes("plugins/hello") && !names.includes("not-saved.md"));
});

test("a release is made once for a version, with every plugin's zip", () => {
  const r = repository();
  const asked = [];
  const gh = (there) => (...args) => (asked.push(args), args[1] === "list" ? JSON.stringify(there.map((tagName) => ({ tagName }))) : "");
  const [made] = release(r.root, { gh: gh(["v1", "hello-v1.2.2"]) });
  assert.equal(made.tag, "hello-v1.2.3");
  assert.match(made.notes, /^- It says hello\.\n\n\*\*Install:\*\*/);
  const create = asked.find((a) => a[1] === "create");
  assert.equal(create[2], "hello-v1.2.3");
  assert.ok(create.some((a) => a.endsWith("hello.zip")) && create.includes("--latest"));
  assert.equal(create[create.indexOf("--target") + 1], git(r.root, "rev-parse", "HEAD").trim());

  asked.length = 0;
  assert.deepEqual(release(r.root, { gh: gh(["hello-v1.2.3"]) }), []);
  assert.deepEqual(asked.map((a) => a[1]), ["list"]);
  assert.equal(release(r.root, { gh: gh([]), dryRun: true }).length, 1);
  assert.throws(() => release(r.root, { gh: () => { throw new Error("no answer"); } }), /no answer/);
});
