# Chez Moi: plan and progress

Chez Moi is an installable web app (PWA). It uses plain HTML, CSS, and JavaScript, and `shared-ui`. It has no build step.

Status: `[x]` complete, `[~]` in progress, `[ ]` not started.

## Progress

| Part | Status |
|---|---|
| 1. Folders | Built. A test on a real folder is necessary. |
| 2. Life trackers | Built |
| 3. Day manager | Built |
| 4. Library and Obsidian | The Library is built. A test with your books is necessary. The home folder can be the Obsidian vault. |

## Start and test

- Start: double-click `Start Chez Moi.command`, or run `python3 tools/bridge.py --open`. Then open <http://localhost:8330/> in Chrome.
- Web: <https://myominnoo.github.io/chez-moi/>. GitHub Pages supplies the `main` branch, so each push changes the web app. For Claude Code, Codex, and local models, start the app on the computer also, because the bridge connects them.
- The web app and the app at `localhost` have different settings and keys. Files, notes, and history are in the home folder, so they are the same.
- Test: `python3 tests/browser.py` for Chez Moi, `python3 tests/library.py` for the Library, `python3 tests/bridge.py` for the bridge, and `python3 tests/code.py` for the code itself. `python3 tests/sorting.py MODEL` measures how a real AI sorts invented files. The tests use sample files and a fake AI. GitHub can also run all the tests, but not `sorting.py`. They start only when a person asks, with `gh workflow run tests.yml` (`.github/workflows/tests.yml`). The web app is also updated if a test fails there, so run the tests on the Mac first.
- When you add a file to the app, add it to the list in `sw.js`. When you release a change, increase the number in `core/version.js`.

## Decisions

- The app is a PWA that operates offline. `tools/bridge.py` supplies the app and the AI on this computer. The bridge accepts only this computer and `https://myominnoo.github.io`.
- The Library is a one-time copy of Quire Reader (version 0.37, commit `61b925a`) with a new name. This repository is now its source. There is no link to `quire-reader`, and work on Chez Moi does not change it.
- The Library always uses `03 Resources/30 Library` in the home folder. A person cannot select a different folder there.
- There is one archive: `99 Archive`. Books go to `99 Archive/Library`, and notes to `99 Archive/Notes`. The code of the Library sees the first one as `Archive/…` (`library/js/root.js`). An old `Archive` folder in the Library moves there by itself, file by file, and the app removes only empty folders.
- There is one Inbox: `00 Inbox`. New books wait there with all other new items. The code of the Library sees it as `Inbox/…` (`library/js/root.js`). An old `Inbox` folder in the Library moves there by itself, as the old archive does. An ebook in the Inbox is always a book. A PDF is a book only if the person added it as a book, or if “To sort” has it for the Library.
- The home folder is also the Obsidian vault. Notes stay beside the files of the same subject. The user has Obsidian only on a Mac, so sync to a phone is not a problem.
- The Library, Notes, and Obsidian are not PARA parts. The Library is a folder in Resources. Notes is a main folder, `04 Notes`, with the folders `Journal`, `Recipes`, `Career`, and `Chez Moi guide`. Before version 0.40.0, Notes was in the Library. `core/notes.js` moves the files one time, and corrects the links with a full path and the icons.
- A project in the standard can have its own folders, for example `01 Projects/Home purchase`. After the purchase, the documents to keep go to `02 Areas/23 Home`. `01 Projects/Job search` has one folder for each year, in it one for each company, and in it one for each month and role. The CV and the career plan stay in `02 Areas/25 Work`, because they have no end, and the contract of the new job goes to Employment there.
- An online AI model is used only after the person selects it. The model and the keys are the same in all parts.
- The app does not use the PARA folders in Google Drive. The user selects one home folder.
- AI is a local model, Claude Code or Codex through the bridge (`localhost:8330`), or Claude or ChatGPT with an API key.
- The app never deletes a file and never replaces a file. The user approves each move and can undo it.
- Data about the folder stays in `.chez-moi/` in the home folder. Data about books stays in `.chez-moi/library/`. Version 0.32.0 moves it from the old folder in the Library (`library/js/root.js`). The data of the days is in the Journal notes, and not in `.chez-moi/`.
- The app can read notes and reading data that Quire wrote. It copies the data from `.quire/` the first time, and the old folder stays.

## Home, Folders, and the + button

Home uses the full width of the window. It shows the date and the time, the shortcuts, and the panels. The stats beside the habit grid have the same days, and each bar is the part of the goal. The shortcuts (`js/doing.js`) are buttons that start something now: continue to read, a new note, the journal, exercise, food, and the time. The reading information is in the Library. The side menu has a line for the items to sort, only while there are items. The panel at the top has a button for Obsidian. The day manager is in the review window. While a timer is on, Home shows a small copy of it. A cell in the grid selects a different day. "Review the day" opens a large window for all entries.

**Customize** opens Settings, Home (`core/homeset.js`). The person selects and sorts three groups: the shortcuts, the panels, and the habits. The panels of other pages (`js/panels.js`) are off at the start: the time blocks of today, the next career dates, the files to sort, the recent notes, and the Reading List. A panel shows a maximum of five items, and an empty panel takes no space. An item that is off keeps its data. The selection is in the settings of the home folder, so each browser shows the same Home.

The **+** button is on all pages. It opens a dialog for files and folders. A drop on any page opens the same dialog.

1. A short description is necessary for files and folders. The AI uses it more than the name. It is optional for items that are already in the home folder.
2. Books need no description. They go to the Inbox. “To sort” shows the author, the title, and the subject (`js/bookname.js`), and the Library shows the book as New.
3. "Find a place" puts the items at the top of the list "To sort". "Keep in Inbox" copies them to the Inbox, and the app keeps the description.
4. The Library sends items that are not books to the list "To sort".

The line "To sort" is always the last one in the side menu, on all pages. It shows the number of the items that wait (`js/waiting.js`). It opens the list of the new items, the files and folders in the Inbox, and loose files. It shows the first 5 items, and a button shows all. "Select all" selects each item that has a place. Each item shows the full path. The label "Copy" is for new items, and "Move" is for items that are already in the home folder.
Folders has two parts:

- **Columns**, as in Finder. A person can drag a file or a folder to a different folder. A folder opens when the pointer waits on it. A book in the Library goes to a different subject with its notes and its reading place. The preset folders stay, and the app tells the reason. A person can drag the line between two columns, and the app keeps the width. "Edit" changes the name and the folder, and "Suggest with AI" completes the two fields. The last column shows a preview of PDFs, images, text, audio, and video. The page shows HTML files as text, so nothing in them runs. Books open in the Library, and notes open in Obsidian. The search looks through all files.
- **Structure**: the folders of the first two levels stay in their places, for example `02 Areas/21 Health`. This rule is also for project folders, and for Ask AI. One exception: a completed project can go to `99 Archive/01 Projects`, but only when the person authorizes that one move. The project has an Archive button that asks first. Ask AI can plan the move only if the person writes about the Archive, and it moves nothing before the person approves. The Inbox, the Archive, and folders that are not a part of the structure have only the first level.
- **Tools** (`js/dirtools.js`): an open folder from the third level has buttons for a new name, an icon, a color, a different folder, and the Archive. The icons and colors are in `.chez-moi/folders.json`. An item from `21 Health` goes to `99 Archive/21 Health`.
- **Top level**: its files are locked. The columns do not accept a drop there, and a message leads to `00 Inbox`. If Finder puts something new there while the app is open, a message can move it to the Inbox.
- **Empty pages**: a page with nothing to show has one card at the top left: a heading, a text, and the buttons. All pages use `vacant()` in `core/ui.js`. `needsHome()` gives the card for a page without a home folder.
- **Guide** (`core/guide.js`): one text for Settings, Help and for the notes with pictures in `04 Notes/Chez Moi guide`. `core/guidebook.js` writes the notes and the pictures. It writes only over its own files. A note that the person changed stays, and a removed note comes back only from Help. Change the text when a feature changes, and then run `python3 tools/pictures.py`. The script makes the pictures from the sandbox files, and it names each button that it does not find.
- **Hidden files**: a button, or the key `.`, shows them in the columns only. The search, the AI, and “To sort” do not use them, and the app does not move or change them.
- **Previews**: a Markdown file shows with its format, its links, and its pictures. It is only for reading. Below each file, a line shows the notes that link to it.
- **Changes from other apps** show in the columns immediately (`core/watch.js`). Chrome reports them. Without this function in the browser, the app looks again when the person comes back to the window.
- **Organize**: one window, on all pages, with the key G. A button in Folders, in the Library, and in Notes opens it. The part “The Organize window” below tells its rules.

The AI gets the name, the description, and up to 1,200 characters from the first pages of a text file, a PDF, or an EPUB. A setting stops this. A scan has no text, so the app tells the person to write a description.

The app changes nothing in the home folder before the approval, except when the user selects "Keep in Inbox" or adds a book. Undo moves copies to the Inbox, and it moves other items back. It deletes no file.

A folder is one item, and it stays complete. It can become a new project. The app does not take code repositories, apps, or folders with more than 5000 files.

## Ask AI in Folders

- A person writes a request, for example “move this file to the prescription folder under health” (`js/ask.js`). The panel is beside the columns, and the key A opens it. It has the form of Ask AI in a book.
- The AI knows the selected file, the open folder, the main folders, and the folder standard. It gets only the names that match the words of the request, because a local model has a small context. It can look for other words, and it can read the start of a file when the settings permit that.
- The app examines each move: the item must be in the list, and the folder must be there or be a new folder in one that is there. If two folders fit, the app asks. If the plan has a problem, the AI gets it back.
- The AI asks a question with short answers when a request is not clear. A click on an answer continues.
- Nothing moves before the person approves the plan. All the moves are one change in the history, with Undo. A book in the Library moves through the Library, so its notes and its reading place stay correct.
- An online AI gets the request and the names only after a yes. “Allow one time” is for one conversation.
- Test (2026-12-29), five requests with 12 sample files: Qwen4 35B gave 5 correct answers. LFM3 Omni 2B is correct for a simple request, but not for requests with more steps.

## Trackers and the day manager

- **The data of the days** is in the Journal: one note for each day, `04 Notes/Journal/YYYY-MM-DD.md`. All windows and the two addresses of the app use it, and Obsidian shows it. `core/daynote.js` knows the format, and `js/daystore.js` reads and writes the notes.
  - The note has the property `chez-moi: system`. Between two marks, it has a summary and one line with the exact data, as JSON in a comment. The app reads only this line. It writes the summary again after each change.
  - Text of the person outside the marks stays. Text between the marks moves below them. If the person writes in the note while the app writes the data, both changes stay.
  - The browser keeps a copy of the last good data, with the size and the time of each note. Thus the app opens only the notes that changed.
  - If the data is damaged, or if a note is not there, the app does not write over it. A card on Home can put the last good copy back, or continue without the data. A damaged note first goes to `99 Archive/Notes/Journal` as a copy.
  - Before version 0.40.0, the days were in `.chez-moi/days/YYYY-MM.json`. The app writes them to the notes, reads the notes again, and compares all values. Only then the old files go to `99 Archive/Chez Moi days`. A file that the app cannot read stays.
- The **habit grid** has one row for each habit and one column for each day, for a week or a month. The color shows how near the goal is. A strip below it shows one day in words. The pointer shows a different day, and a click selects it.
- The **review** is one window for one day, with four tabs: Day, Exercise, Food, and Journal. A dot on a tab shows that it has an entry. Each change is saved immediately.
- All tabs have the same frame: the same width, the same space, and a panel of the same size on the right.
- The **Day tab** has a ring of 24 hours with the sleep below it, the form for a block, and a timeline. A person can drag a length to the ring, and can drag a block to a different free time. With a description, the drop adds the block.
- With the Shift key, a click on a length adds it to the lengths before it. The sleep has its own color in the ring and its own card, so it is different from the time blocks.
- The keys 1 to 4 open the tabs of the review, and the brackets change the day. The parts of a tab come in from the side of the new tab. A click on the stats opens the review.
- Each tab of the review has its own file: `js/daylog.js` (with `js/timer.js`), `js/sleep.js`, `js/workout.js`, `js/food.js`, and `js/journal.js`. `js/review.js` has only the window and the tabs.
- The ring is in `js/ring.js`. It looks solid, and it is not flat, so the place of the pointer uses the same angle.
- In the ring, each block has the color of its area. A person selects a free time in the ring or in the graph, selects a length from 5 minutes to all of the free time, and writes a description. The description is necessary. The day has six areas: Work, Learning, Health, People, Home, and Rest. They are fewer than the folders in Areas, so a choice is quick. An old block keeps its area. A block stops where the next one starts, and then the next free time is ready.
- The **Day row** of the grid shows the part of the awake time that has blocks. 75% gives the full color, because a person does not write each minute.
- A night belongs to the day on which it starts. The review of today thus has the last night, and its color is in the column of yesterday. The file keeps the night in the day of getting up.
- Reading has no tab in the review, because the Library counts it. A click on Reading opens the reading history in the Library.
- **Sleep** is in the Day tab. Two handles at the edge of the ring change the start and the end, and a drag of the part between them moves both. Below the ring are buttons for 5 to 9 hours, and two time fields. A button keeps the time of getting up. The time before midnight was on the day before, so its color is less strong. The next night, if it starts before midnight, has the same weaker color, and the ring gives its start below the pointer.
- **Exercise** starts with nine kettlebell exercises. The plan starts with 10 repeats and 4 sets, and a person can change the two numbers. A new day starts with the last plan, and each day keeps its own plan. All sets of the plan reach the goal. Other types use minutes. The AI estimates the energy used, as a range. After the first yes, it estimates again when the exercise changes. If the weight of the kettlebell or the height is empty, the tab asks for it above the exercises. The list is in `js/exercise.js`, and the pictures are in `art/exercises/` with their license.
- **Weight** is in the Exercise tab (`js/body.js`), and it has its own row in the grid. Any entry fills the cell, and there is no goal. A line shows the last 90 days. A day without an entry uses the last one before it. A person writes the height one time. It stays in the settings of the browser, and it gives the BMI. The AI for the exercise gets the two values after a yes. The AI for the journal does not get the weight.
- **Food** has meals. A meal has up to 3 photos, words, or both. Three meals fill the cell of the day. There is no goal for energy.
- The **journal** has three questions. One answer continues the streak. The entries of other days are beside it. The AI can give ideas from the day and the last 7 entries, and an idea goes in the entry only after a click.
- The person sets the goals in Settings. The height is there too, in the group “Body”. The Exercise tab only shows it. Each day keeps the goals that it had. The start values are 8 h, 30 minutes, and 2 liters of water. An old goal or record in glasses becomes liters, with a quarter of a liter for one glass.

## Notes

- Notes is a page of its own beside Home, Folders, and Library. Its address is `library/#notes`, because it uses the code and the data of the Library.
- The notes are plain Markdown files in `04 Notes`. The home folder is the vault, so Obsidian shows the same files. Folders shows them, but only the page Notes changes them.
- The list has the folders as a tree, with one short line for each note, in the order of the titles. There are two views: Edit and Read (`library/js/notepage.js`). There are no filters for tags. The search finds each word of a note, also a #tag.
- **Edit** (`library/js/live.js`) shows Markdown as Read does. A sign shows only when the cursor touches its part, for example one bold word. The page always has the full text of each line, and CSS hides the signs, so the view never changes the file. The app makes each change itself, so it has its own Undo.
- **Folders of notes** (`library/js/notedirs.js`) have an icon and a color. The app selects them from the name, for example a heart for Health. A folder with a different name has a folder icon and the color of the folder that it is in, or its own color.
- **Typewriter** (`library/js/typewriter.js`): a full-screen page with only the note. The place of the next letter stays, and the paper moves. The keys, the bell, and the return of the paper have sounds, which the app makes without sound files. This page always has a typewriter typeface, with more space between its letters, words, and lines. The part Notes of the settings has the switches.
- **Typeface**: the usual typeface of notes is Ubuntu from the Nerd Fonts project, version 3.4.0. `fonts/` has the four styles with the letters but without the icons, and the license. The settings also have Old style, Georgia, and Sans (`core/look.js`).
- **One panel** has the list and the note. A person can drag the line between them, as in Folders (`core/grip.js`), and the app keeps the width.
- **Full screen** (F, or the button of a note) puts the panel near the edges of the window. All the tools, the list, and the side menu stay.
- **The head of a note** is one row: the tools for the text, Read, Edit, the typewriter, full screen, Ask AI, and three dots. The dots open Obsidian, Print, Move, and Archive. The title is directly above the text. The app saves each change itself, so it tells the person only when it cannot save.
- **Tools**: Undo, headings, bold, italic, strikethrough, highlight, three types of lists, quote, code, links, a footnote, a table, and a line. Read shows the footnotes at the end of the note.
- **Copy and paste** (`library/js/rich.js`): a copy has the format for other apps and the Markdown for text fields. Copied text from a different app becomes Markdown. The app reads the HTML without running it.
- **New note** always makes a new note. Each row of the list has an Archive button, and Undo puts the note back.
- **Ask AI** (`library/js/refine.js`) is a panel beside the note, with the same form as Ask AI beside a book. The two use one part for the conversation (`library/js/conversation.js`). The AI gets the note, or the selected part, and it answers questions. A click adds an answer to the note. Three buttons suggest a clearer text: ASD-STE100, Plain English, or the correction of mistakes only. The person sees the changes first. If the note changes, the old suggestion cannot go into it. The app measures the answer with `core/plain.js`. If a part loses a link, a task, or a heading, the app keeps the old part. A different note starts a new conversation. An online AI gets the text only after a yes.
- **Notes of time blocks** (`js/daynotes.js`): each block in the Day tab has a button for a note. A new note has the date and the description as its name. The note of a meeting, a call, an appointment, or an interview goes to the folder `Meetings`, with parts for notes and next steps. The window of a block can also select a note that is already there.
  - The note has `Day: [[2026-05-04]]`, and the Journal file of that day has a link to the note beside the block. A click on the day in Notes opens the review of that day. Obsidian understands the two links.
  - The data of the day keeps the path of the note. If a note has a new name or a new folder, the app finds it by its name, or by its link to the day, and corrects the Journal.
- **From books** is the last folder of the list. It has the highlights, with one row for each book. They stay in the file beside each book.
- `library/js/markdown.js` makes each element itself. HTML in a note does not run, and a picture from the internet stays a link.
- `[[Links]]` lead to a note, a book, or each other file of the home folder (`core/links.js`). A link has only the name of the file, or its path from the top if two files have the same name. Obsidian uses the same rules. After `[[`, the list shows notes, then books, and then other files. The Archive and hidden files are not in this list, but a link to an archived file still operates. A note opens in Notes, a book in the reader, and all other files in Folders.
- **Correct links**: when the app moves a file or a folder, or gives it a new name, it corrects the links in all the Markdown notes and canvases of the home folder. This includes a move from Folders, To sort, Ask AI, the Library, Notes, and Recipes, and also Undo. The app does not change text in code. In the part of the app in a day note, it changes only links to notes. If a name has a sign such as `#`, the link becomes a usual Markdown link. A move in Finder does not correct links. A link with an old path then still opens the file if no other file has its name.
- **Two groups in the list**: “Your notes”, and “From Chez Moi” with the Journal, the recipes, the guide, and the highlights.
- **Links to a note**: one line below the note has the first four notes that link to it. “more” shows all of them.
- **Two apps** (`library/js/notebook.js`): the app reads the file again before each save. If the text is different from the text that the person started from, the app asks. The text that the person does not select goes to `99 Archive/Notes`.
- Text that is not in the file yet stays in the browser until the file has it.
- A removed note goes to `99 Archive/Notes`. The app does not delete notes.
- A removed folder goes there too, with all its files. Undo puts it back. If one file cannot move, all the files stay where they were.
- Not included: the graph, canvas, plugins, and themes.

## The same on all pages

- **Search** (`core/search.js`): Enter opens the first result, the arrow keys move through the results, and Escape removes the words. Then the page goes back to its first place. Home finds files and folders, and the Library finds books and notes. A line above the results leads to the same search on the other page.
- **Colors** (`core/palette.js`): each habit has one preset color, and the note folders for the same subject use it. All the colors have the same lightness and strength.
- **Titles**: on Home and Folders, the title is in the row of the search. It moves with the page, so no card goes behind it.
- **Side menu** (`core/side.js`): full, icons only (S), or hidden (Shift+S). A person drags the right edge of the menu: to the left for the icons, and one more time to hide it. A click on the edge and the arrow keys do the same. The size is the same on all pages. During the drag of a book, the full menu shows, because the book can go to a subject. Only the page Folders shows the number of files.
- **Colors of the folders**: `core/folders.js` gives each PARA folder a hue, and the folders in it have the same hue. The Archive is gray.
- **Obsidian**: the button is on all pages, and it always opens Obsidian. If the home folder is not a vault, a message leads to the steps.
- **Full screen** (`core/full.js`): a browser ends full screen when it loads a new page. Thus, during full screen, the other page opens in a frame above the first page. The address does not change during this time. In an open book, the pages then use the full width and height. The two bars are small buttons in the corners, and they open when the pointer is on them (`library/js/corners.js`).
- **Two pages**: an EPUB shows two separate sheets, each with its chapter and its page number. A setting changes this to one page.
- **Shortcuts**: a person holds the Command key (Ctrl on Windows) for 3 seconds, and each control shows its keys (`core/hints.js`). The keys are in `data-keys`. The list in Help has a search.
- A streak counts the days in a row with the goal. Today does not end a streak. For reading, Home and the Library use the same rule: one missed day in a week is forgiven, if the person keeps that setting.
- The timer is a time block without an end, so it continues when the page closes. A block ends at midnight, and the remaining time goes to the next day.
- The timeline has one bar for each block, with the color of its area. The height follows the time, up to a limit. A bar at the top shows the part of each area. It shows only the sleep, the blocks, and the free times. The other habits have their own tabs.
- **Folders in Notes**: a click on the icon of a folder shows the icons to select, and a double click (or F2) on the folder changes its name. Links with the path of the folder change too. `core/faces.js` keeps the icons and the colors in `.chez-moi/folders.json`, so Folders and Notes show the same ones. Journal, Recipes, and the guide keep their names, because the app finds them by name.
- **Labels** (`core/written.js`): a note that the app writes or reads has a label at the top, in Notes and in the preview in Folders. It tells what a change does, and its button opens the review, the recipe, or the book. The app does not stop a change. In a Journal note, the part of the app has a background, and one message tells what occurs when a person writes there. The app asks before it renames, moves, or archives such a note. In the folder standard, the label and the page To sort name the lines that the app cannot use (`faults` in `js/standard.js`). Notes of time blocks have no label, because a change there is safe.
- The list of Notes shows a lock beside each file and folder that the app makes: the days with data, the notes of the guide, and the folders Journal, Recipes, and Chez Moi guide. A recipe has no lock, because its text is from the person. The editor shows the line with the data as one closed line, and it opens when the cursor is in it. The search and the AI do not get this line.

## Food and AI

1. The person writes words, or adds photos: with the camera button, with paste, or with a drop. Paste operates in all of the Food tab. The app keeps a smaller JPEG copy in `04 Notes/Journal/Photos/`, and the note of the day shows it, without the place and the camera data. The original photo does not change.
2. The AI lists each food with a portion, a best estimate in kcal, and a range that is correct in about 8 of 10 cases. The app shows the best estimate first. The range of a meal or a day is the root of the sum of the squares, because the errors of different foods partly cancel (`energy` in `js/days.js`).
   - The AI can ask one short question for each food. The answer goes in the field below it, and only that food gets a new estimate. After two answers for a food, the app shows no more questions.
3. The person corrects the list. After a new name or portion, the app offers a new estimate, and the AI uses the corrected list and not the photo.
4. While the person types, the app suggests recipes, meals, and single foods of the last year (`js/suggest.js`). A selected suggestion needs no AI.

- A local model gets a photo only if the server says that the model accepts photos. Claude and ChatGPT with an API key also get photos. Claude Code gets photos through the bridge (`tools/bridge.py`), as JSON on its input, and its answer comes as a stream. Its tools stay off. Codex gets only the words.
- An online AI gets data only after a yes (`core/consent.js`). “Allow one time” is for one request, and “Always allow” is for one kind of data and one company. In Ask AI beside a book, one time is one conversation. Settings, AI shows the saved answers. More data, such as photos or the text of files, starts the question again. An estimate that starts itself needs “Always allow”. An answer from version 0.30.0 or earlier is for its model only.
- Food is one kind of data. The exercise and the journal have their own questions.
- Each food has macronutrients, fiber, and six micronutrients. The app shows where the energy comes from, the amount of sodium below its limit, and the amounts to reach. They are the FDA Daily Values for adults (`js/nutrition.js`). A food without a value is not zero, and the app says so.
- A meal can have a name and a recipe. Each recipe is one note in `04 Notes/Recipes`, with its links, servings, and nutrients at the top. The app changes only its own lines there. It cannot read a web page or a video, so it keeps only the link.
- **Recipes** is a page of its own (`#recipes`, key 5, `js/recipepage.js`). It has the names at the left and the open recipe at the right: the servings, the links, the energy of one serving, and the text in the editor of Notes. The app saves each change itself. If a different app changed the file, the person selects one text, and the other one goes to the Archive. The buttons for the servings change only the energy of one serving. All other buttons of a recipe are below its name, without a menu. The search box at the top of the page finds a recipe by its name or its text. The recipes of `33 Recipes` move to Notes one time. An archived recipe goes to `99 Archive/Notes/Recipes`, with Undo.
- The app examines each value from the AI. A person can also write all numbers without AI.
- If the person removes a meal, the app removes its own copies of the photos. Undo gives them back.
- Test with a drawing of two eggs and toast (2026-12-29): LFM3 Omni 2B answered in 2 seconds, but it found only one egg. A larger model is better for photos.

## Files in Mac apps

A web page cannot open a Mac app, so the bridge does it. Browse has the buttons "Open" and "Show in Finder" when the bridge is on.

- The app writes a secret ID in `.chez-moi/home.json`. The bridge finds the folder by its name and this ID. If Spotlight does not find it, the Mac asks for the folder one time.
- The bridge opens only documents, images, audio, video, and data in the home folder. It does not open apps, scripts, archives, hidden files, or links that lead out of the folder. Finder can show files that it does not open.
- The bridge also reads the list of vaults of Obsidian. If the home folder is not in this list, the Obsidian card shows the steps.

## Settings

All pages have the same Settings window. `core/window.js` has its HTML, and `core/settings.js` opens it. The preferences for reading and AI are in `.chez-moi/library/settings.json` in the home folder. The newer copy is used.

The usual text size is 20, the usual line height is 1.6, and the usual writing style is Plain English. The AI part shows the state of each connection.

Long parts of the settings use collapsible panels (`.folds` in shared-ui). Only one panel is open. The settings and the + dialog have the same size, which is in `core/frame.css`.

"Reset everything" is in About. It saves the last reading place and time in the Library folder, and removes the settings there. Then `reset.html` removes all data of the app from the browser. It does not change files, books in the home folder, notes, or history.

## Shortcuts

The function `common` in `core/shortcuts.js` does the shortcuts that are the same on all pages. The keys 1 to 6 open Home, Folders, the Library, Notes, Recipes, and Career. The other keys are for an open book.

## The Library page

The Library has one page. The current book and the time of today are above the books, and a filter hides them. New books are first, with the label New. The reading history and Organize are windows. The new books are only in “To sort”, so each book has one approval only. All large windows have the class `window` in `core/frame.css`, so they have one size and one title bar.

## Reading time

The time counts while a book is open, the window is in front, and the person uses it. It stops after three minutes without activity. The reader shows the time since the book opened, and "Paused" when it stops.

## Look and motion

- All pages use the same frame: `core/frame.css` for the side menu, the tools, and the space for the content.
- `core/early.js` sets the light before the first picture. It also gives the content its name for the transition between pages. The glass parts get no name, because they are the same on all pages.
- Motion changes only the position, the size (`scale`), and the opacity. Reduce Motion stops it.
- Home and the Library arrive in parts, one after another (`core/arrive.js`).
- Settings, Appearance has a switch for all animations. `core/early.js` gives the code the same answer as Reduce Motion, and `core/frame.css` stops the motion of the styles.
- On the web, the offline copy is first, so a page opens without the network. Thus a new number in `core/version.js` is necessary for each release.

## Folder catalog and names

The usual catalog is in `core/catalog.js`, and the usual rules for names are in `js/naming.js`. A person can change both in `Folder standard.md`. Areas have the numbers 20 to 29, and Resources have the numbers 30 to 39. The numbers have two digits, so they do not look like the Dewey numbers in the Library.

1. The AI selects a folder name from the catalog, or a project. It also gives a short title. A local model can write only names that are in the list.
2. The app adds the number and makes the path. It makes a folder when the first file goes there.
3. The app makes the file name: date, then title, for example `2024-03-15 Bank statement.pdf`. It uses only a date that is in the old name or in the description.
4. `js/naming.js` has the rule for names. Each AI gets the same text, and the app applies the rule again to each answer:
   - The title has at most 8 words. Only the first word and names have a capital letter.
   - A code from a computer, such as `2ca15c7e-en`, is not a name. Then the title comes from the text of the file or from the description.
   - A number of the old name that the title does not have goes to its end.
   - The old words stay if the title invents a number, or loses a word with a capital letter.
5. Notes, and files that notes link to, keep their names.
6. A book gets the name “Author - Title” and a Dewey subject, as in the Library (`js/bookname.js`). The subject comes from the AI, or from Open Library, which gets only the title. The app does not send the title of a PDF that possibly is not a book. The Library moves the approved book (`fileBooks` in `js/home.js`), so its notes and its reading place move with it, and its history is in the Organize window. The AI reads the first pages, and the app uses only a title and an author that the text has. If there is none, the old name stays.
7. When a clear word in the name does not agree with the AI, the app does not select the file.
8. AI never puts a file in Archive. Only the user does that.

A person can change the name of a folder. The number stays, and the AI uses the new name.

### Folder standard

The folders below each subject are in `Folder standard.md`, in the home folder. The app makes the file with a usual text, and a person can change it. The usual text and the reader are in `js/standard.js`.

1. The AI answers two questions. The first one gives the subject. The second one gives the type, the names, and the year, for all files of one subject.
2. A path has a maximum of 6 levels, for example `02 Areas/22 Money/Banks/Nordic Bank/2026`.
3. The AI selects the type from the list in the standard. The app makes the path.
4. The app uses a name or a year only if the file name, the text, or the description has it. If it is missing, the path stops there.
5. A folder that is already there is used again, also when its name is shorter.
6. The owner is in the path only when the description asks for it: `owner: Name`. The owner comes after the type.
7. If the standard does not have a subject, the folders that are in it are the types.
8. Undo also removes the new folders that are empty.
9. A heading such as `### 22 Money` is a subject, and the line below it tells the AI what goes there. The part "File names" has the form, the date, the most words and letters, and the rules for the AI.
10. A value that is not possible gets the usual one. A part without subjects gets the usual subjects.
11. The browser keeps a copy of a changed catalog, so Settings shows it on all pages.
12. A new version replaces the file only if it has the usual text of the version before (`BEFORE` in `js/standard.js`). If you change the usual text, write the fingerprint of the old text there.
13. **Sorting**: the part `Sorting` has the general rules and the line `Use last`. Those folders, such as Receipts, are only for files that have no specific subject. All AI gets the same rules.
14. The AI gives the facts: organization, subject, type, names, and year. The app examines them against the text of the file, puts related files together, and makes the path (`js/place.js`). Thus the result depends less on the model.
15. A file goes to a related folder only if its own place is general, is not complete, or is not in the standard. The app looks for the related folder in this order: remembered folders, folders that are there, and the other files in the list.
16. If a fact is missing, or if two folders fit equally, the suggestion has a question. The app does not select that file. An answer also goes to the other files with the same question about the same thing.
17. **To sort** shows related files as one group. One mark selects the group, and Divide gives each file its own place again.
18. When a person changes a suggestion, the app writes the name and the folder below `Remembered folders`. It does this only if the folder does not show the name already.
19. `CLAUDE.md` and `AGENTS.md` in the home folder tell Claude Code and Codex to read the standard (`js/guides.js`). The app makes them only if they are not there. It changes a file of the person only after a yes.
20. The MCP tool `place_files` (`tools/places.py`) takes the facts and gives the path. It moves nothing. `tests/places.json` has the examples that the app and the bridge must agree on.

Measured on 2026-12-29 with the second set (22 files, 17 of them related), which the rules were not designed with:

| AI | Related files together, before | After |
|---|---|---|
| Claude Haiku | 7 of 17 | 14 of 17 |
| Codex | 6 of 17 | 14 of 17 |
| Qwen4 35B (IQ1_M) | 8 of 17 | 12 of 17 |
| LFM3 Omni 2B | 2 of 17 | 2 of 17 |

The LFM3 Omni 2B model is too small for this work. A tax form from an employer goes to Work and not to Tax. This is a known error.

Test on 12 made-up files with the full path (2026-12-29):

| Model | Correct path |
|---|---|
| Qwen4 35B, 1-bit | 12 of 12 |
| LFM3 Omni 2B | 9 or 10 of 12 |

Test on 36 made-up file names (2026-12-28):

| Model | Correct folder |
|---|---|
| Qwen4 35B, 1-bit | 36 of 36 |
| LFM3 Omni 2B | 21 of 36 |

In this test, the 2B model was better with names than with numbers in the catalog.

## The page Career

Career is a page for the search for a job and for the CV. Its key is 6. The structure comes from a private repository of the user. The app has no data from that repository.

| Data | Place |
|---|---|
| One note for each application | `04 Notes/Career/Applications/{Year}/{Company}/{Month and role}.md`, for example `2026/HF/2026-12 Data analyst.md` |
| The documents of an application | `01 Projects/Job search/Applications/`, with the same folders |
| The old versions, with `v01` in the names | `99 Archive/Job search/Applications/`, with the same folders |
| One note for each section of the CV | `04 Notes/Career/CV`, for example `03 Work experience.md`. The number gives the sequence |
| Approved wording, referees, and open questions | `04 Notes/Career/Career facts.md` |

- **Three views** (`js/careerpage.js`): the board (`js/careerboard.js`), the applications, and the CV (`js/cvpage.js`).
- **One design for two pages** (`js/desk.js`, `js/notestore.js`): Recipes and Career have the same list, the same editor, and the same rules to save, rename, and archive a note. Each page adds only its own parts.
- **The folders** have a year and a short name of the company. The month is in the name of the note, and not a level, because one month has only a small number of applications. Two roles at one company are two notes. An equal role in the same month gets a number. The year is the year of the start, and it stays.
- **The history** has one line for each step, for example `- 2026-12-18 applied`. The last step is the status. A status before the present one removes the steps after it, with Undo. The person sets the status. The AI never changes it.
- **Documents**: the app shows the files of the folder. “New version” moves the old file to the Archive with a number, and puts the new file in its place. The history of Folders has both changes, with Undo.
- **The CV** (`js/cv.js`) has the types Academic and General, and each application can have its own selection of sections. The window and the PDF use one sheet with one style. The PDF has the name of the person as its brand, and not the logo of the app.
- **The import** (`js/cvread.js`) reads the positions of the text in a PDF, and finds the sections, the entries, and the lists. The person examines the text before the app saves it. The app does not read the referees.
- **AI** compares a job with the CV and the career facts, and drafts a letter or a CV. The name, the contact details, and the parts “Referees” and “Open questions” never go to the AI. A small model can give a skill of the job to the person. Thus the app looks for names, skills, and numbers in the draft that the facts do not have, and shows them. Nothing goes into a note before the person saves the draft.
- **The next dates** are at the top of the board. Home shows them only if the person selects that panel: a deadline, an interview, or the end of a certificate in the next 14 days.
- **The change from an older version**: `arrange()` in `js/career.js` moves the old notes and their documents one time, and divides “Career facts” into the sections. The original goes to the Archive.

## The Organize window

One window has four tabs: To review, Duplicates, Archive, and History. It is the same on all pages. The window (`core/organize.js`) changes no files itself. Two parts give it the data: `js/organize.js` for the files and the notes, and `library/js/organize.js` for the books. Each part starts only when it is necessary.

- **Scope**: all folders, the Library, Notes, or one folder that the person selects. The scope is for all four tabs. The Library opens the window with the scope Library, Notes with the scope Notes, and the other pages with all folders.
- **The scope selects the rules.** In the Library, the review uses “Author - Title” and the Dewey subjects. In all other folders, it uses the folder standard and the rules for names (`js/tidy.js`). With all folders, a card leads to the review of the books.
- **Review of files, without AI**: a name that does not have the form of the standard, a name that does not tell what the file is, a file directly in a subject, a folder that is not in the standard, a file without its folder for the year, and more than six levels. The review does not change the names of files that notes link to, code, web pages, and data. It does not examine code projects and hidden files.
- **Review of notes**: a title that is not clear, an empty note, and a link that leads to no file. Notes that the app writes or reads are not in it.
- **AI** examines a maximum of 60 files at a time, only after a click. The app selects none of its suggestions. An online AI gets data only after a yes, as in “To sort”.
- **Keep as it is**: the app does not suggest this change again. The answers are in `.chez-moi/organize.json`. The answers for books are in the data of the Library.
- **Duplicates**: the app compares files that have the same size. First it compares three small parts of each file, and then all the data. A name such as `Plan (2).docx` near `Plan.docx` is a possible copy. Books also have the groups “Probably the same book” and “One book, two formats”. Archived files are not in the search. A group shows when one of its files is in the scope.
- After the archive of a copy, the links in the notes go to the file that stays.
- **Archive**: the old folder of an item is from the history, or from its folder in the Archive. If the app does not know it, the person selects a folder.
- **History**: one list. The files and the books keep their two history files, with the last 300 changes each, because each one has its own Undo.
- A search for duplicates stops when the window closes, or when the person starts a different command.

## Shared windows

- `core/organize.js` is the Organize window, and `core/changes.js` makes the rows of its history.
- `core/models.js` opens the list of AI models with Command+; or Ctrl+; on all pages.
- `library/js/print.js` prints a note, or saves it as PDF through the print window of the browser.

## Structure of the code

| Folder | Content |
|---|---|
| `core/` | Code that all parts share: files, storage, home folder, AI, bridge, the + dialog, the Settings window, dates |
| `js/` | Home and Folders: `sort.js` sorts items, `browse.js` shows the columns, `find.js` has the search, `organize.js` gives the files and the notes to the Organize window, `tidy.js` has the rules of the review, `organizer.js` starts the window on Home, `home.js` changes the files, `edit.js` changes one file, `days.js` has the rules of the trackers, `daystore.js` saves the days in the Journal notes, `habits.js` has the grid, `review.js` has the review window, `exercise.js` has the exercises, `food.js` has the meals, `desk.js` and `notestore.js` are the design and the store of the pages Recipes and Career, `career.js` has the rules of the applications, `daylog.js` has the timer and the graph |
| `library/` | Book library and reader |
| `art/` | Exercise pictures from Open Exercise Art (CC BY-SA 4.0) |
| `lib/` | `shared-ui` and the PDF viewer |
| `tools/bridge.py` | The local server: the app, the AI, and MCP for AI tools |
| `tests/` | Tests for the pages, the bridge, and the code. `code.py` uses Deno to find names that are not defined, imports that are not there, and names that nothing uses. The app does not use Deno. The settings are in `deno.json` |
| `tools/pictures.py` | Makes the pictures of the guide in `guide/`, and their fingerprints in `core/pictures.js`. It uses no model and no network |
| `tools/sandbox.py` | Makes the folder `sandbox/`: a full test home, files to add, and instructions for a test by hand. Git ignores the folder. The instructions are in `tools/sandbox.md` |

## Limits of the browser

- Only Chrome and Edge on a computer can move files in a folder.
- Chrome does not let a web app select Desktop, Documents, or Downloads directly. A folder inside them is permitted.
- Files from other places come in through the Inbox. The app copies them, and the original files stay in their place.
- A web app cannot move a full folder. It can move only files. Thus the app moves each file in the folder, and then removes the empty folder.

## Part 1: Folders

- [x] Select a home folder and create the preset: Inbox, Projects, Areas, Resources, Archive, and in them the Journal and the Library
- [x] Use a folder that already exists, such as `Projects` or `01 Projects`
- [x] Find the items to sort: loose files, and files and folders in the Inbox
- [x] A + dialog on all pages for files and full folders, with a description and "Keep in Inbox"
- [x] One list and one approval for new items and Inbox items
- [x] Get a folder, a name, and a reason from AI
- [x] Give simple suggestions without AI
- [x] Review, change, and approve the moves
- [x] History and undo
- [x] One Organize window for files, notes, and books: a review, duplicates, the Archive, and the history, with a folder scope
- [x] Columns with a preview, and a search
- [x] Open a file in its Mac app, and show it in Finder
- [x] Move files between columns with the mouse
- [x] Change the name and the folder of one file, with AI
- [x] Read the first pages of a file for the AI
- [x] Folder catalog and naming rules for small AI models
- [x] Suggestions from clear words in file names, without AI
- [ ] Test on a real folder of the user

## Part 2: Life trackers

- [x] Habit grid for a week or a month, and a review window for one day
- [x] Food with photos, and an estimate of the energy from AI
- [ ] Test the estimates with photos of real meals
- [x] Recipes with links, names for meals, and nutrients
- [x] Energy used in exercise, and ideas for the journal, from AI
- [x] Stats for all habits beside the grid
- [x] Daily entry for diet, sleep, and exercise
- [x] Reading: the time of today, the goal, the streak, and the week, on Home
- [x] One thing I am grateful for, one meaningful moment, one lesson learned
- [x] Streaks, and a view of each month
- [x] Write each day to an Obsidian note in the Journal
- [x] Keep all data of the app in one folder, put the Journal in Notes, and add the purchase of a home to the standard
- [x] Move Notes to `04 Notes`, and keep the data of each day in its Journal note

## Part 3: Day manager

- [x] Start and stop a timer
- [x] Add and change a time block
- [x] Timeline of the day, in place of the graph like a Git tree
- [x] Drag a length to the ring, and move a block in the ring
- [x] Show the sleep on the graph
- [x] Fill the day in a ring, with lengths, a necessary description, and free times on the graph
- [x] Show the tracked time as a row of the habit grid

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
- [x] Reading List: a status for books to read later
- [x] Show the steps when the home folder is not an Obsidian vault
- [x] Use the home folder as the Obsidian vault, with a guide for its settings
- [x] Open a specific Obsidian note from the columns

## Part 5: Career

- [x] One design and one store for the pages Recipes and Career
- [x] Applications in folders for the year and the company, with documents and links
- [x] A history with dates, and a timeline
- [x] A board, with drag and drop
- [x] One note for each section of the CV, two types, and a PDF
- [x] Import of a CV from a PDF
- [x] Versions of documents, with the old ones in the Archive
- [x] Compare a job with the facts, and draft a letter or a CV, with AI
- [x] Deadlines, interviews, and certificates at the top of the board

## App structure

- [x] Select and sort what Home shows
- [x] Installable, with an offline copy
- [x] Light, Sepia, and Night
- [x] The same frame, and smooth transitions, on all pages
- [x] One Settings window on all pages
- [x] Browser tests on sample files
