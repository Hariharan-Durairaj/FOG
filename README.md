# SASES FOG

Field Operations Guide as an installable web app. Content is managed in a OneDrive folder; this project copies it, builds a static site and publishes it with GitHub Pages. Once opened on a phone, the whole guide is stored on the device and works without a connection.

- Editors: see [docs/EDITOR-GUIDE.md](docs/EDITOR-GUIDE.md).
- All settings (site name, entry sizes, time zone, OneDrive folder name, colours): [`config.mjs`](config.mjs).
- Logos: `src/brand/` holds the browser tab icon (`fog-tab.svg`), the app icons (`fog-app*.svg`), the SES logo for the header and footer (`ses-logo-white.svg`, white, with the brand clear space of one checker square built into its viewBox) and the Government of South Australia logo for the footer (`gov-sa-logo-white.svg`, white; leave it out to hide it). Replace a file with one of the same name and rebuild.
- Colours follow the SASES brand guide: SES Navy `#1E3D78` and SES Orange `#FF6600` (`src/app.css` and `config.mjs`).

## Publishing with GitHub Pages

The **Publish** workflow (`.github/workflows/publish.yml`) runs every 15 minutes, on every push to `main`, and on demand (*Actions → Publish → Run workflow*). It downloads the OneDrive folder, and if the content or the app changed it builds the site and publishes it to GitHub Pages.

One-time setup:

1. **OneDrive access.** On a computer with [rclone](https://rclone.org/downloads/), run `rclone config` and create a remote named `onedrive` for the Microsoft account that holds the `FOG` folder. Run `rclone config show onedrive` and copy the whole output, including the `[onedrive]` line.
2. **Repository secret.** In *Settings → Secrets and variables → Actions*, add a secret named `RCLONE_CONF` containing that output.
3. **GitHub Pages.** In *Settings → Pages*, set *Source* to **GitHub Actions**.

The workflow keeps the OneDrive sign-in renewed by itself (an encrypted copy is kept in the Actions cache). If a run reports that it cannot connect, repeat steps 1 and 2. Files that could not be converted are listed as warnings on the run's summary page.

## How it works

1. `bin/sync.sh` (or the workflow) copies the OneDrive folder with rclone, then compares a fingerprint of the content with the last build. If nothing changed it stops.
2. `build/build.mjs` turns the folder tree into static pages: folders become sections, Word documents become pages, PDFs become pages of page pictures (via pdf.js) with a link to the original, `.html` files become interactive tools (see below), pictures are resized to WebP. The finished build is swapped into place in one step.
3. GitHub Pages serves the built folder. For local testing, `server/serve.mjs` serves it; unknown addresses must return `404.html`.
4. The service worker (`sw.js`, generated from `src/sw.js`) lists every file with a fingerprint. Devices download everything on the first visit and afterwards only the files whose fingerprint changed.

```
config.mjs        settings
build/            scan.mjs (folder rules), docx.mjs (Word to HTML), pdf.mjs, link.mjs, tool.mjs (interactive tools), icons.mjs, render.mjs (pages), build.mjs
src/              app.css, app.js, sw.js
server/serve.mjs  static file server for local testing
bin/sync.sh       OneDrive copy + rebuild when changed (local copy)
.github/          GitHub Pages workflow
test/             Playwright checks
```

## Requirements

- Node.js 20.19 or later (the workflow uses 22)
- rclone 1.60 or later
- An `https://` address (GitHub Pages provides one). Phones only allow installing and offline use on `https://` addresses.

## Bottom bar and what3words

On phones and tablets a bottom bar links Home, Search, Quick access, Key contacts and My location; on wide screens the same pages are linked from the header. Their addresses (`search/`, `quick-access/`, `key-contacts/`, `my-location/`) are reserved, so a section can never take them.

**My location** shows the phone's GPS position (works offline) and links to the what3words and Emergency+ apps (links in `config.mjs`). When the build has a what3words API key in the environment variable `FOG_W3W_KEY`, the page finds the position as soon as it opens and shows it as a what3words address (convert-to-3wa: the coordinates are sent to what3words, which needs signal). Without signal the page waits and fills in the words when the phone is back online. A key in a public website can be read by anyone, so keep it out of this repository: for GitHub Pages it comes from the repository secret `FOG_W3W_KEY` (*Settings → Secrets and variables → Actions*), which the Publish workflow passes to the build step. The key is restricted by HTTP referrer to `https://hariharan-durairaj.github.io/*`.

## Interactive tools

An `.html` file in the content becomes a page that shows it in an `<iframe srcdoc>` (`build/tool.mjs`), sandboxed with `allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox` and without `allow-same-origin`. That gives the tool an opaque origin: its scripts cannot read the guide's `localStorage`, cookies, service worker or page, and it has no address of its own on the site (so it can never run unsandboxed there). It is saved offline as part of its page. Search indexes the tool's visible text (no scripts or styles). A tool must be a single file; the build warns about pictures, scripts or styles it loads from beside it, and skips the `Name_files` folder that "Save as web page" creates. Files over 3 MB or that do not look like a web page are skipped with a warning.

`src/app.js` talks to the tool by `postMessage`: the tool sends `fog:tool-height` (the frame is resized, so the page scrolls as one) and `fog:tool-ready`; the page sends `fog:settings` with `theme` and `textSize` after `fog:tool-ready`, on load and when the menu changes. The frame stays invisible until then, so a phone in dark mode does not flash the tool dark on a light guide. Tools without messages are shown after loading in a 75vh frame that scrolls. Editor-facing rules are in `docs/EDITOR-GUIDE.md`.

## OneDrive access

- The rclone config holds a remote named `[onedrive]` for the Microsoft account that owns the `FOG` folder. It is a personal account (`drive_type = personal`).
- For GitHub Pages it is stored as the `RCLONE_CONF` repository secret (see above). For a local copy (`bin/sync.sh`) it is the file in `FOG_RCLONE_CONF` (default `~/.fog-rclone.conf`), mode 600. Treat it as a password. Never print it or commit it.
- rclone renews the access token and writes it back to the config file, so a local file must stay writable.
- If a sync reports a sign-in error, run `rclone config reconnect onedrive:` on a computer with a browser, then update the secret (or the local file) with the new config.
- The sync only reads from OneDrive. It never changes the OneDrive folder.

## Running it by hand

```sh
npm ci
node build/build.mjs path/to/content dist     # build
node server/serve.mjs dist 8043               # serve on http://localhost:8043
FOG_DATA=./data FOG_RCLONE_CONF=~/.fog-rclone.conf bin/sync.sh   # copy from OneDrive, build to data/dist
```

## Tests

Needs Playwright with Chromium.

```sh
NODE_PATH=<folder containing playwright>:$PWD/node_modules node test/e2e.cjs path/to/sample-content
node test/shots.cjs http://localhost:8043/ out-folder     # phone screenshots
```

To use an installed Chromium instead of Playwright's own, set `CHROMIUM_PATH` (for example `/usr/lib/chromium/chromium`).

The checks emulate an iPhone 13 and a Pixel 7 and cover: every page loading offline, layout width, search, section filter, pictures, colours, "Page not found", install rules, and an update (change a document, rebuild, reopen).

## Notes

- A file that cannot be read (corrupt document, EMF/WMF or HEIC picture) is skipped with a warning in the build report. A broken document shows "This document could not be displayed".
- If the content folder comes back empty, the build stops and the existing site is kept.
- Pages are plain HTML with relative links, so the site works under any address or sub-path.
