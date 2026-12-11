# Planner desktop app

The Planner screens in a real window, built with Electron. This folder is the app; `../mockups` stays a separate, frozen try-out.

## What it does today

- Shows the same screens as the mockup: Backlog, Board view, Timeline, tickets and Settings.
- Keeps its data on the computer, like the mockup does.
- Reads the ticket files of a repo (`.planner/`, see `../llms.txt`) and shows in Settings what it found and which files have a mistake.

Not yet: the screens do not show or change the ticket files. The tested logic for that is in `src/core`, ready to be wired in.

## Run it

```
cd app
npm ci
npm start
```

## Where things are

| Folder | What |
| --- | --- |
| `src/main.js` | The Electron main process: the window, and what the screens may ask the computer. |
| `src/preload.cjs` | The only door between the screens and the computer. |
| `src/updater.js` | Looks for a newer release on GitHub and installs it. Installed Windows app only. |
| `src/renderer/` | The screens. Plain HTML, CSS and JavaScript, no build step. |
| `src/core/` | The logic, with no screen and no Electron in it: dates, ticket files, ids, order, dependencies, the `.planner` folder. |
| `tests/unit/` | Unit tests of `src/core`. Node only, milliseconds. |
| `tests/e2e/` | App tests: the real app, clicked through with Playwright. |
| `tests/built/` | One check that the built app starts. |
| `tests/mockup/` | Mockup tests: the clickable mockup in a browser. |

## Tests

New logic starts with a failing unit test in `tests/unit/`. A browser test is only for what needs a window.

| Command | What it checks |
| --- | --- |
| `npm run lint` | Mistakes a test might not run into. |
| `npm run types` | The types, from the JSDoc comments. |
| `npm test` | The unit tests. |
| `npm run test:e2e` | The app tests. Run `npx install-electron` once first: it downloads Electron. On Linux without a screen: `xvfb-run -a npm run test:e2e`. |
| `npm run test:e2e:screens` | The app tests twice on Linux: on a big screen and on a small one, where the page has to scroll. The Windows test machine has a small screen, so run this before a push. |
| `npm run test:mockup` | A few tests of the clickable mockup in `../mockups`, in Chromium. Run `npx playwright install chromium` once first, or set `PLANNER_CHROMIUM` to a Chrome that is already there. |
| `npm run test:all` | All five, in that order. |

Every pull request runs all of them on GitHub, and the app tests run on Linux and on Windows (`.github/workflows/app-test.yml`). The mockup tests run on Linux.

In an app test, any error the page throws fails the test. Each test starts its own copy of the app with an empty profile.

## Get the Windows app

The installer is built on GitHub (`.github/workflows/app-release.yml`):

- **A release**: set the version in `package.json` and merge. Then on the repo's Releases page press "Draft a new release", type a new tag `app-v<version>` (for example `app-v0.1.1`), pick "Create new tag" and press "Publish release". A few minutes later the installer is in that release. Pushing the tag with git does the same.
- **A try-out build**: in the Actions tab, open "App release" and press "Run workflow". The installer is kept with that run for 14 days.

## Updates

The installed Windows app updates itself (`src/updater.js`). At start, and every six hours, it looks at the newest release on GitHub. A newer version is downloaded in the background. A note then offers "Restart and update"; without that it installs when the app closes.

- Only a release counts: a pushed tag `app-v<version>`. A try-out build is never picked up.
- A release marked as pre-release is skipped.
- An app installed before this was added has to be installed by hand one more time.

The installer is not signed. Windows shows "Windows protected your PC" the first time: click "More info", then "Run anyway".
