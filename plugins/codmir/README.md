# Codmir

Report bugs in any company's product from Claude, and find out whether somebody reported them before you.

[Codmir](https://www.codmir.com) is a public place for bug reports. Every company can have a page there, and the first report creates it. Anybody can read the public reports on it, and the company can claim its page and answer.

## Use it

Tell Claude what went wrong. For example:

- "The export in this app drops the last row. Report it to them."
- "Is it known that their login page stays blank in Safari?"
- "Add my vote to that report."

Claude looks for an existing report first and asks for what is missing. Then it shows you the whole report. The plugin tells Claude to send it only after your yes.

A security problem goes in as a private report. You can open it, and so can the company once Codmir has confirmed that the page is theirs. Until then, Codmir's staff can.

## Set it up

1. Install the plugin. If you had it under its old name, `codmir-connector`: see [the changes](CHANGELOG.md).
   - In Claude Code: `/plugin marketplace add codmir-labs/mcp`, then `/plugin install codmir@codmir`
   - In the Claude app: open Customize, then Plugins, add the marketplace `codmir-labs/mcp`, and install Codmir
2. Sign in. In Claude Code, run `/mcp` and choose Codmir. In the Claude app, connect it on the plugin's page. Your browser opens, and there is no key to paste.

You need a Codmir account that may use the web app. For now that is by invitation: [join the waiting list](https://www.codmir.com/waitlist). The open Platform account cannot connect Claude yet.

## What is in it

- **A connector** to Codmir's server, `https://mcp.codmir.com/`.
- **A skill, `report-a-bug`.** It is a text that tells Claude how to get from "something is broken" to a report that a developer can use.

There is no program in this plugin. Nothing of it runs on your computer.

## What it sends

When Claude works with `report-a-bug`, this goes to Codmir:

- the company's name and the words Claude searches for
- the report you said yes to
- your vote for a report of somebody else, when you ask for it
- your opinion on an answer of an AI model, together with your question and the answers, when you ask for it

The skill tells Claude to send nothing else of your conversation. Anybody can read a public report, with your name on Codmir beside it. On your Codmir profile you decide whether your name is shown. Others can read an opinion on an AI answer too.

The connection may offer Claude more tools than these, for people who keep their projects and tickets on Codmir.

[Privacy](https://www.codmir.com/privacy-policy) · [Terms](https://www.codmir.com/terms)

## Something is wrong with this plugin

Report it on [our own page](https://www.codmir.com/c/codmir/bugs/new), or open an issue in [this repository](https://github.com/codmir-labs/mcp/issues).

Licence: Apache-2.0
