---
name: upgrade-game-model
description: "Run kstyled's full upgrade pass after a new AI model ships: check React Native, Expo and Babel versions, re-read the runtime, the Babel plugin and the docs, prove and fix defects, repeat until two rounds are clean, then merge and release. Use when asked for upgrade-game-model, when a new model is out, or to go over the whole repository again."
---

# Upgrade Game Model

A stronger model finds defects the previous one missed. Run this once per new
model over the whole repository, not a diff. The name is shared with the
maintainer's other projects; there is no game or model code here to look for.

Finished means proven fixes, merged and released to npm, with the repository on a
clean, up-to-date `main` and no branches left over. A list of ideas is not
finished. `$loop-enhance` is the other pass: it uses the project as its users do,
at any time.

## Authority

Invocation authorizes edits, commits, one topic branch, one PR, its squash merge
when every check is green, and the npm release in section 7. Keep working through ordinary
choices and record them in the PR. These still need the maintainer:

- a change to the public API, or a style that would look different in apps that
  already ship, unless "Is It Intended?" says to fix it;
- a higher minimum version of React Native, Babel or Node for users;
- announcements, new issues, and work that belongs to someone else's open PR.

## 1. Take Stock

1. `git status`, stashes and branches first. Someone may be halfway through
   something: do not delete, stash or commit work you did not make, and use a
   separate worktree when the checkout holds any. Then fetch and create a
   `chore/<kebab-case>` branch from `origin/main`.
2. Read `README.md` and `CONTRIBUTING.md`, `.github/workflows` and the last release notes. They outrank
   this file where they disagree; then correct this file.
3. Read the previous pass: merged PRs whose body names this skill, with what they
   left open. Then open issues, open PRs, security alerts and failed runs on
   `main`. A macOS job that never got a runner is not a defect.
4. Run the checks in section 6 and keep the results. Fix what already fails first.
   A check that cannot run here is unverified, not passed.

## 2. Check Versions

Read the vendors' own release notes since the version in the repository. A search
summary or memory is not a source.

| What | Declared in |
| --- | --- |
| React Native, React, Expo | peer and development dependencies of `packages/*`, `packages/example` |
| Babel | `packages/babel-plugin-kstyled/package.json` |
| TypeScript, ESLint, Jest, tsup, Turborepo | root and package manifests |
| Docusaurus | `packages/docs/package.json` |
| pnpm, Node, GitHub Actions | root `package.json`, `.github/workflows` |

For each: current version, latest stable, what it breaks, and one decision.

- **Take it** when users keep their minimum versions and all checks pass. Change
  the pin, lock file, CI, examples and guides together.
- **Ask first** when it raises a user's minimum version, or is a new major of
  something users see. Prepare the migration note.
- **Hold it** when something upstream blocks it, and name the blocker beside the
  pin. Check every existing hold: the blocker may be gone.

Run `pnpm outdated -r` and `pnpm audit`. Dependabot alerts are off here, so an empty
security tab proves nothing. Fix by `pnpm.overrides` in the root `package.json`, then
build the docs and open them: a forced major of `css-what` or `domutils` breaks
Docusaurus's `cheerio`.

## 3. Audit

Give one independent read-only auditor each area, all at once, with the commit but
not your suspicions. Where the host has no subagents, take them one after another.

| Area | Look for |
| --- | --- |
| `packages/babel-plugin-kstyled` | Templates that compile to another meaning, scope and name clashes, hoisting, source maps, Windows paths, caches |
| `packages/kstyled` runtime and parser | Differences from the plugin, order of styles, themes, refs, input that never ends |
| Types of both packages | Right code that fails, wrong code that passes, both module formats |
| `packages/docs`, READMEs, `packages/example` | An example that does not run or does not match the code |
| CI and tooling: `.github`, `scripts`, tests | A check that cannot fail, a test that passes with the source broken, dead files |

Ask for defects with proof: `file:line`, the exact steps that trigger it, the wrong
result, why no other guard prevents it, the smallest fix and the test to add. "No
defects found" is a valid result. Also ask them to break the source on purpose:
tests that still pass are too weak.

Check every finding yourself. Drop what cannot be reproduced, what the docs state
as a decision, and matters of taste. A bug in one place is usually a class:
the Babel plugin and the runtime parser, every shorthand, and `styled` as well as `css`.

## 4. Fix

- Write the test first and see it fail on the old code. For code no test reaches,
  record what you ran instead.
- Fix the cause with the smallest change that keeps the public API. Check that a
  fix does not undo something done on purpose (`git log -S`).
- Subagents leave changes uncommitted. Read the whole diff yourself; their report
  is not proof.
- Improve as well as repair: clearer errors, shorter guides, missing tests, dead
  files removed after a search proves nothing uses them. Skip a change that nobody
  would notice.

## 5. Repeat Until Clean

After each batch rerun the checks for the touched paths and audit again with fresh
auditors, since one that saw the first version defends it. Change the angle each
round:

1. each area from the files;
2. the complete diff, only for what it removed, narrowed or broke;
3. random templates, a few thousand of them, compiled and parsed at runtime: any difference is a bug in one of the two;
4. an app on the previous release with this build installed;
5. the PR's own claims, each proven again at the head commit.

Stop after two consecutive full rounds with nothing to fix. Do not invent findings
to fill them.

## 6. Checks

```sh
pnpm install --frozen-lockfile
pnpm check                              # lint, types, tests, build, publint
pnpm publish:dry
pnpm --filter kstyled-docs build        # the documentation site
```

Then use it: the example app on web, one iOS simulator and one Android emulator. Before
a release install both packed files in a copy of cpk-ui, and run its `tsc`, `test` and
`test:runtime`: it is the largest user of kstyled.

## 7. Ship

Before the merge, in the PR:

- For a release: both packages bumped to the same version, and `CHANGELOG.md`.
- Correct this file where the run showed a wrong or missing step. What only shows
  after the merge gets a small PR of its own.

Then:

1. Open one PR and name this skill in its body, so the next pass finds it. List the
   fixes by effect on a user, the version table, and what stays unverified.
2. When the checks are green, read the review comments and fix the real ones. If
   the review bot is rate limited, say so and read the diff once more yourself.
3. Squash merge with `--delete-branch` and `--match-head-commit <sha>`. Never skip
   hooks and never turn on auto-merge.
4. When nothing changed that users install, skip the release and go to section 8.
5. Otherwise run `publish.yml` with `tag=latest`: first `dry_run=true`, then `false`.
6. Confirm it from outside: `npm view kstyled version`,
   `npm view babel-plugin-kstyled version`, and https://crossplatformkorea.github.io/kstyled/.
   npm can show the old version for several minutes: look for `+ kstyled@<version>` in
   the log before you suspect a failure, and never publish twice.
7. cpk-ui and expo-template-cpk use kstyled. Say in the report when they have to follow.

## 8. Finish

1. Close your own or a bot's PRs that the merge replaced, and issues that the release
   fixed, each with a short comment that names the version. Somebody else's PR is the
   maintainer's decision.
2. Delete this pass's branch here and on GitHub. Delete another leftover branch only
   when its tip now is the head commit of its merged PR
   (`gh pr view <branch> --json state,headRefOid`). Leave every other one and name it
   in the report.
3. Stop the servers, simulators and browser tabs you started, and remove temporary
   folders and your worktree. Return to `main` and fast-forward it: `git status` is
   clean and `HEAD` equals `origin/main`. A checkout that held someone's work before
   you came stays exactly as it was; say so in the report.
4. Report in the language of the request: what got better and why it matters,
   the released versions with their links, what was not verified, and what waits for a decision.

## Lessons

- **Most style bugs were differences between the two paths.** Compare their output
  before you believe either.
- **Yoga is not CSS.** Measure `flex` changes with the layout engine, not in a browser.
- **The docs site needs a newer Node than the packages.** Its `parse5` 8 cannot be loaded
  by old versions; `packages/docs/README.md` says which ones work.
- **Tests in cpk-ui can hit their time limit under load.** Rerun those before you look for
  a cause here.
