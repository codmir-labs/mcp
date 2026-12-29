# Contribute

Issues and pull requests are welcome.

- **Something in Codmir does not work:** report it on [our page](https://www.codmir.com/c/codmir/bugs/new). A security problem belongs there too, marked as one. Then it stays private. Please do not open an issue for it.
- **A question or an idea:** open an issue.

## Change a plugin

The plugins for Claude live in `plugins/`, one folder for each. This is how to change one:

1. Change the files.
2. Raise `version` in `plugins/<name>/.claude-plugin/plugin.json`. People who installed the plugin get your change only with a new version.
3. Say in `plugins/<name>/CHANGELOG.md`, below a heading with that version, what is different for the person who uses it.
4. Look whether everything is in order. You need Node 22 or newer and git, and nothing to install:

   ```bash
   node --test .github/scripts/plugins.test.mjs
   node .github/scripts/plugins.mjs check --base origin/main
   ```

5. Try it: `claude plugin validate plugins/<name>`, then `/plugin marketplace add <your folder>` in Claude Code.

After the merge the new version becomes a [release](https://github.com/codmir-labs/mcp/releases) by itself.

## Change the MCP server

`@codmir/mcp` is built elsewhere, and this repository holds only its README. Open an issue for a change of the server. Corrections of the README are welcome as a pull request.
