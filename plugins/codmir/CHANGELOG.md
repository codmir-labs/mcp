# Changes

## 1.1.0

- The plugin is called `codmir` now. It was `codmir-connector`. If you have it installed in Claude Code, run `/plugin marketplace update codmir` once and start Claude Code again: then it has the new name. Claude may ask you to sign in to Codmir again. If you still see the old name after that, uninstall it and install `codmir`.
- New: the skill `report-a-bug`. Claude looks for an existing report first, asks for what is missing, and shows you the whole report. It is sent only after your yes.
- The plugin lives in `codmir-labs/mcp` now. Before, it was in `codmir-labs/mcp-plugin-anthropic`.
