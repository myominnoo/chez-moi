# Chez moi: plan and progress

Chez moi is an installable web app (PWA). It uses plain HTML, CSS, and JavaScript, and `shared-ui`. It has no build step.

Status: `[x]` complete, `[~]` in progress, `[ ]` not started.

## Progress

| Part | Status |
|---|---|
| 1. Folders | Built. A test on a real folder is necessary. |
| 2. Life trackers | Not started |
| 3. Day manager | Not started |
| 4. Library and Obsidian | The Library is built. A test with your books is necessary. The home folder can be the Obsidian vault. |

## Start and test

- Start: double-click `Start Chez moi.command`, or run `python3 tools/bridge.py --open`. Then open <http://localhost:8330/> in Chrome.
- Web: <https://myominnoo.github.io/chez-moi/>. GitHub Pages supplies the `main` branch, so each push changes the web app. For Claude Code, Codex, and local models, start the app on the computer also, because the bridge connects them.
- The web app and the app at `localhost` have different settings and keys. Files, notes, and history are in the home folder, so they are the same.
- Test: `python3 tests/browser.py` for Chez moi, and `python3 tests/library.py` for the Library. The tests use sample files and a fake AI.
- When you add a file to the app, add it to the list in `sw.js`. When you release a change, increase the number in `core/version.js`.

## Decisions

- The app is a PWA that operates offline. `tools/bridge.py` supplies the app and the AI on this computer. The bridge accepts only this computer and `https://myominnoo.github.io`.
- The Library is a one-time copy of Quire Reader (version 0.37, commit `61b925a`) with a new name. This repository is now its source. There is no link to `quire-reader`, and work on Chez moi does not change it.
- The Library always uses `03 Resources/30 Library` in the home folder. A person cannot select a different folder there.
- Only the Library sorts books. Other parts put books in `03 Resources/30 Library/Inbox`.
- The home folder is also the Obsidian vault. Notes stay beside the files of the same subject. The user has Obsidian only on a Mac, so sync to a phone is not a problem.
- The Library and Obsidian are not PARA parts. The Library is a folder in Resources. The Journal, `02 Areas/20 Journal`, will have one note for each day.
- An online AI model is used only after the person selects it. The model and the keys are the same in all parts.
- The app does not use the PARA folders in Google Drive. The user selects one home folder.
- AI is a local model, Claude Code or Codex through the bridge (`localhost:8330`), or Claude or ChatGPT with an API key.
- The app never deletes a file and never replaces a file. The user approves each move and can undo it.
- Data about the folder stays in `.chez-moi/` in the home folder. Data about books stays in `.chez-moi/` in the Library folder.
- The app can read notes and reading data that Quire wrote. It copies the data from `.quire/` the first time, and the old folder stays.

## Home and Folders

Home is the place to add and sort files. Folders is the place to find them.

1. The user drops files or folders on a page, or selects them with the **+** button. All ways go to the drop zone on Home.
2. A short description is necessary for new items. The AI uses it more than the name. It is optional for items that are already in the home folder.
3. "Find a place with AI" puts the items at the top of the list "To sort". "Keep in Inbox" copies them to the Inbox, and the app keeps the description.
4. The list also has the files and folders in the Inbox, and loose files. It shows the first 5 items, and a button shows all.
5. Each item shows the full path. The label "Copy" is for new items, and "Move" is for items that are already in the home folder.
6. The app changes nothing in the home folder before the approval, except when the user selects "Keep in Inbox".
7. Undo moves copies to the Inbox, and it moves other items back. It deletes no file.

A folder is one item, and it stays complete. It can become a new project. The app does not take code repositories, apps, or folders with more than 5000 files.

Folders shows all files, or the files of one part. The search looks through all files. History has all copies and moves.

## Look and motion

- All pages use the same frame: `core/frame.css` for the side menu, the tools, and the space for the content.
- `core/early.js` sets the light before the first picture. It also gives the content its name for the transition between pages. The glass parts get no name, because they are the same on all pages.
- Motion changes only the position, the size (`scale`), and the opacity. Reduce Motion stops it.
- On the web, the offline copy is first, so a page opens without the network. Thus a new number in `core/version.js` is necessary for each release.

## Folder catalog and names

The catalog is in `js/catalog.js`. Areas have the numbers 20 to 29, and Resources have the numbers 30 to 39. The numbers have two digits, so they do not look like the Dewey numbers in the Library.

1. The AI selects a folder name from the catalog, or a project. It also gives a short title. A local model can write only names that are in the list.
2. The app adds the number and makes the path. It makes a folder when the first file goes there.
3. The app makes the file name: date, then title, for example `2024-03-15 Bank statement.pdf`. It uses only a date that is in the old name.
4. The old words stay if the title loses or invents a number, or loses a word with a capital letter.
5. Notes, files that notes link to, and books keep their names.
6. When a clear word in the name does not agree with the AI, the app does not select the file.
7. AI never puts a file in Archive. Only the user does that.

A person can change the name of a folder. The number stays, and the AI uses the new name.

Test on 36 made-up file names (2026-12-28):

| Model | Correct folder |
|---|---|
| Qwen4 35B, 1-bit | 36 of 36 |
| LFM3 Omni 2B | 21 of 36 |

In this test, the 2B model was better with names than with numbers in the catalog.

## Structure of the code

| Folder | Content |
|---|---|
| `core/` | Code that all parts share: files, storage, home folder, AI, bridge, light, dates |
| `js/` | Home and Folders: `drop.js` adds items, `sort.js` sorts them, `find.js` finds them, `home.js` changes the files |
| `library/` | Book library and reader |
| `lib/` | `shared-ui` and the PDF viewer |
| `tools/bridge.py` | The local server: the app, the AI, and MCP for AI tools |
| `tests/` | Browser tests |

## Limits of the browser

- Only Chrome and Edge on a computer can move files in a folder.
- Chrome does not let a web app select Desktop, Documents, or Downloads directly. A folder inside them is permitted.
- Files from other places come in through the Inbox. The app copies them, and the original files stay in their place.
- A web app cannot move a full folder. It can move only files. Thus the app moves each file in the folder, and then removes the empty folder.

## Part 1: Folders

- [x] Select a home folder and create the preset: Inbox, Projects, Areas, Resources, Archive, and in them the Journal and the Library
- [x] Use a folder that already exists, such as `Projects` or `01 Projects`
- [x] Find the items to sort: loose files, and files and folders in the Inbox
- [x] Drop zone on the home page for files and full folders, with a description and "Keep in Inbox"
- [x] One list and one approval for new items and Inbox items
- [x] Get a folder, a name, and a reason from AI
- [x] Give simple suggestions without AI
- [x] Review, change, and approve the moves
- [x] History and undo
- [x] Catalog of all files, by part, with a search
- [x] Folder catalog and naming rules for small AI models
- [x] Suggestions from clear words in file names, without AI
- [ ] Test on a real folder of the user

## Part 2: Life trackers

- [ ] Daily entry for diet, sleep, and exercise
- [~] Reading time from the Library. The home page shows the time of today. The tracker is not started.
- [ ] One thing I am grateful for, one meaningful moment, one lesson learned
- [ ] Calendar and streaks
- [ ] Write each day to an Obsidian note in `02 Areas/20 Journal`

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
- [x] Use the home folder as the Obsidian vault, with a guide for its settings
- [x] Open a specific Obsidian note from the list of all files

## App structure

- [x] Installable, with an offline copy
- [x] Light, Sepia, and Night
- [x] The same frame, and smooth transitions, on all pages
- [x] Browser tests on sample files
