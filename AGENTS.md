# AGENTS.md

Read [`llms.txt`](llms.txt) before you do anything. It explains what Planner is, where things live, and how ticket files are written.

This file is short on purpose. Keep it that way.

## A new rule costs $1

The owner of this repo prices every rule added to this file at **$1**. Every rule is read by every agent on every run, for as long as the repo lives. A rule that is not needed keeps costing.

So before you add one, check all of these:

1. **Did it go wrong twice?** One mistake is not a rule. Fix the mistake.
2. **Can the repo enforce it instead?** A test, a check or clearer code beats a sentence here.
3. **Is it a fact, not a rule?** How something works belongs in `llms.txt` under the right heading, or in a comment next to the code.
4. **Does a rule here already cover it?** Then sharpen that one. Do not add a second.
5. **Would the owner pay $1 for this sentence?** If you are not sure, do not add it. Ask in your pull request.

If it still has to be a rule:

- Write it as one line.
- Say in the pull request what went wrong twice and why nothing else fixes it.
- The list below holds **at most 7 rules**. To add one when it is full, remove or merge one in the same change.

The same price applies to any "always", "never" or "must" line you add to `llms.txt`.

## Rules

1. For anything about tickets, follow `llms.txt`. Do not invent fields or values.
2. `mockups/` is plain HTML, CSS and JavaScript with no build step. Keep it that way.
3. Work on a branch and open a pull request. Put no AI session links in commits or pull requests.
