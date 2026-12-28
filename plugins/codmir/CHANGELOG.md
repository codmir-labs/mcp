# Changes

## 1.1.0

- The plugin is called `codmir` now. It was `codmir-connector`. If you have it installed in Claude Code, run `/plugin marketplace update codmir` once and start Claude Code again: then it has the new name, also when Claude Code says that a plugin failed to update. Claude may ask you to sign in to Codmir again. If you still see the old name after that, run `/plugin marketplace remove codmir`, then the two install commands in the [README](README.md). In the Claude app, remove the old plugin and install `codmir`.
- New: the skill `report-a-bug`. Claude looks for an existing report first, asks for what is missing, and shows you the whole report. The skill tells Claude to send it only after your yes.
- The plugin lives in `codmir-labs/mcp` now. Before, it was in `codmir-labs/mcp-plugin-anthropic`.
