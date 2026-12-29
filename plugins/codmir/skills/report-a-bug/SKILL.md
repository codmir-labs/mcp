---
name: report-a-bug
description: Report a bug in any company's product through Codmir, or find out whether it is known already. Use when the user has a problem with software, a website, an app or an AI model that somebody else makes, wants to tell that company, asks whether others have the same problem, or wants to add their vote to a report.
---

# Report a bug with Codmir

Codmir is a public place for bug reports. Anybody can read the public reports on a company's page, and the company can claim its page and answer. A company without a page gets one with its first report, so use the name the company uses for itself.

This skill works with the tools of the Codmir connector: `search_bug_reports`, `report_bug`, `upvote_bug_report` and `report_feedback`. If they are missing, Codmir is not connected yet. Tell the user how: in Claude Code with `/mcp`, in the Claude app under Connectors, then sign in in the browser. Do not try to send a report in another way.

## 1. Understand the problem

Take what you can from the conversation, then ask for what is missing, at most three questions at once:

- which company and which product, and the version if it is known
- what happened, with the exact words of the error
- what should have happened
- the steps that lead to it, from the beginning
- where it happened: the system, the browser or the app, and their versions

Write down only what the user told you or what you have seen yourself. If you are not sure about a step or a cause, say so in the report.

If the bug is in the user's own code, help to repair it instead. This skill is for products that somebody else makes.

## 2. Look whether it is known

Search with the company's name and one or two words of the error. The search looks for exactly the text you give it, so a whole sentence finds nothing. Try other words before you decide that it is new.

If a report describes the same bug, show it with its link and offer to add the user's vote to it. That helps more than a second report.

## 3. Write the report

- The title names the thing and what goes wrong, such as "Export to CSV drops the last row".
- One bug for one report.
- Put the exact words of the error into the description. The search reads only the title and the description.
- Write in English, so that the company can read it, and leave the words of an error as they are. If the user writes in another language, tell them in that language what the report says.
- Take out what is nobody's business: keys, passwords, tokens, cookies, e-mail addresses, phone numbers, names of other people and of customers, internal addresses, and file paths that show a person's name. Write `[removed]` in their place.

An opinion on an answer of an AI model is not a bug report. For that there is `report_feedback`, with the same care. It sends the question and the answers too, and others can read them: show all of it and wait for a yes. Give no link afterwards, because Codmir has no page for it yet.

## 4. Decide whether it is a security problem

Could somebody use this to see, change, take or delete something that is not theirs, to get in without permission, or to stop the service for others? If so, or if the user is not sure, send it as a security report. It is private then. Everything else is public at once, and anybody can read it.

Describe the hole, and do not try it out on a system that is not the user's own.

## 5. Show it and wait for a yes

Show the whole report as it will be sent. Say whether it will be public or private, and that the user's name on Codmir stands beside it, unless their profile there hides it. Send it only after a clear yes, and send nothing else of the conversation. If something changes, show it again.

Afterwards give the user the link. If it is private, say who can open it, and that nobody gets a message about it yet: if it is urgent, the user should write to the company as well.
