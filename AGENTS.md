# AGENTS.md

Read [`llms.txt`](llms.txt) before you do anything. It explains what Planner is, where things live, and how ticket files are written.

This file is short on purpose. Keeping it short is your job.

## You own the rule list

No human approves a rule here, and none will tidy the list for you. You decide when a rule is worth adding, and you answer for the whole list: its length, its overlap and its dead rules. Do not ask the owner whether to add one. Decide.

## A new rule costs $1

The owner of this repo prices every rule in this file at **$1**. Every rule is read by every agent on every run, for as long as the repo lives. A rule that is not needed keeps costing. You are spending the owner's money, so spend it like your own.

Add a rule only when all of these are true:

1. **It went wrong twice.** One mistake is not a rule. Fix the mistake.
2. **The repo cannot enforce it.** A test, a check or clearer code beats a sentence here.
3. **It is a rule, not a fact.** How something works belongs in `llms.txt` under the right heading, or in a comment next to the code.
4. **No rule here covers it yet.** If one does, sharpen that one. Do not add a second.
5. **It is worth $1.** If you doubt it, the answer is no.

When you add one:

- Write it as one line.
- Say in the commit message what went wrong twice and why nothing else fixes it.

## Keep the list clean

Every time you touch this file, read all the rules again:

- Delete a rule that no longer earns its $1: the code enforces it now, or the thing it guards is gone. Deleting is free.
- Merge two rules that say almost the same.
- The list holds **at most 7 rules**. To add one when it is full, remove or merge one in the same change.

The same price applies to any "always", "never" or "must" line you add to `llms.txt`.

## Rules

1. For anything about tickets, follow `llms.txt`. Do not invent fields or values.
2. `mockups/` is plain HTML, CSS and JavaScript with no build step. Keep it that way.
3. Work on a branch and open a pull request. Put no AI session links in commits or pull requests.
