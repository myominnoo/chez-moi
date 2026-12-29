# Chez moi: plan and progress

Chez moi is an installable web app (PWA). It uses plain HTML, CSS, and JavaScript, and `shared-ui`. It has no build step.

Status: `[x]` complete, `[~]` in progress, `[ ]` not started.

## Progress

| Part | Status |
|---|---|
| 1. Folders | Built. A test on a real folder is necessary. |
| 2. Life trackers | Not started |
| 3. Day manager | Not started |
| 4. Library and Obsidian | The Library is built. A test with your books is necessary. Links to one Obsidian note are not started. |

## Start and test

- Start: double-click `Start Chez moi.command`, or run `python3 tools/bridge.py --open`. Then open <http://localhost:8330/> in Chrome.
- Test: `python3 tests/browser.py` for Chez moi, and `python3 tests/library.py` for the Library. The tests use sample files and a fake AI.
- When you add a file to the app, add it to the list in `sw.js`. When you release a change, increase the number in `core/version.js`.

## Decisions

- The app is a PWA that operates offline. `tools/bridge.py` supplies the app and the AI on this computer.
- The Library is a one-time copy of Quire Reader (version 0.37, commit `61b925a`) with a new name. This repository is now its source. There is no link to `quire-reader`, and work on Chez moi does not change it.
- The Library always uses the Library folder in the home folder. A person cannot select a different folder there.
- Only the Library sorts books. Other parts put books in `05 Library/Inbox`.
- An online AI model is used only after the person selects it. The model and the keys are the same in all parts.
- The app does not use the PARA folders in Google Drive. The user selects one home folder.
- AI is a local model, Claude Code or Codex through the bridge (`localhost:8330`), or Claude or ChatGPT with an API key.
- The app never deletes a file and never replaces a file. The user approves each move and can undo it.
- Data about the folder stays in `.chez-moi/` in the home folder. Data about books stays in `.chez-moi/` in the Library folder.
- The app can read notes and reading data that Quire wrote. It copies the data from `.quire/` the first time, and the old folder stays.

## Structure of the code

| Folder | Content |
|---|---|
| `core/` | Code that all parts share: files, storage, home folder, AI, bridge, light, dates |
| `js/` | Home page and folder organizer |
| `library/` | Book library and reader |
| `lib/` | `shared-ui` and the PDF viewer |
| `tools/bridge.py` | The local server: the app, the AI, and MCP for AI tools |
| `tests/` | Browser tests |

## Limits of the browser

- Only Chrome and Edge on a computer can move files in a folder.
- Chrome does not let a web app select Desktop, Documents, or Downloads directly. A folder inside them is permitted.
- Files from other places come in through the Inbox. The app copies them, and the original files stay in their place.
- A web app cannot move a full folder. It can move only files.

## Part 1: Folders

- [x] Select a home folder and create the preset: Inbox, Projects, Areas, Resources, Obsidian, Library, Archive
- [x] Use a folder that already exists, such as `Projects` or `01 Projects`
- [x] Find the files to sort: loose files and files in the Inbox
- [x] Drop or add files to the Inbox
- [x] Get a folder, a name, and a reason from AI
- [x] Give simple suggestions without AI
- [x] Review, change, and approve the moves
- [x] History and undo
- [x] Catalog of all files, with a search
- [ ] Test on a real folder of the user

## Part 2: Life trackers

- [ ] Daily entry for diet, sleep, and exercise
- [~] Reading time from the Library. The home page shows the time of today. The tracker is not started.
- [ ] One thing I am grateful for, one meaningful moment, one lesson learned
- [ ] Calendar and streaks
- [ ] Write each day to an Obsidian note

## Part 3: Day manager

- [ ] Start and stop a timer
- [ ] Add and change a time block
- [ ] Day graph like a Git tree: the day is the main line, each area is a branch, each time block is a commit
- [ ] Show habits and reading on the graph

## Part 4: Library and Obsidian

- [x] Copy Quire Reader into this repository, and change its name to Library
- [x] Use the Library folder of the home folder
- [x] Share the code for files, storage, AI, light, and dates
- [x] Use one bridge, one offline copy, and one install
- [x] Read notes and reading data from Quire
- [x] Show the current book and the reading time on the home page
- [ ] Test with the books of the user
- [x] Open Obsidian, with an optional vault name
- [x] Open the current book
- [ ] Open a specific Obsidian note

## App structure

- [x] Installable, with an offline copy
- [x] Light, Sepia, and Night
- [x] Browser tests on sample files
