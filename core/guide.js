// The guide to all the features. Settings, Help shows it, and the app writes the same text to a file in the home folder.
// Change it when a feature changes. Each part starts with "## ", because Settings shows each part as a panel.
export const GUIDE_FILE = 'Chez Moi guide.md';
export const GUIDE = `# Chez Moi guide

The app writes this file, and it replaces it when a new version has a new guide. If you change the file, the app keeps your text and stops the updates. You find the same guide in Settings, Help.

## Start

- Select one home folder in Chrome or Edge on a computer. The app makes the main folders in it.
- The side menu has Home, Folders, Library, Notes, and Recipes. The keys 1 to 5 open them.
- The **+** button is on all pages. You can also drop files on any page.
- Hold the Command key for 3 seconds (Ctrl on Windows) to see the shortcuts of the page.
- Your files stay on your computer. The app never deletes a file and never replaces one. Removed items go to **99 Archive**.

## The main folders

- **00 Inbox**: new files and new books that wait for a place. Put all new items here, also when you use Finder.
- **01 Projects**: work with a goal and an end, for example Home purchase or Job search.
- **02 Areas**: parts of your life without an end, for example Health, Money, and Home.
- **03 Resources**: material for later, for example Articles, Guides, and Recipes. The Library is here too.
- **99 Archive**: completed and removed items.
- The top level is locked. Its files and the folders of the first two levels stay in their place.
- The file **Folder standard.md** has the subjects, the folders in them, and the rules for names. You can change it in a text editor.
- The hidden folder **.chez-moi** has the data of the app. Do not change it.

## Add and sort files

- Select **+**, add files or folders, and write a short description. The AI uses the description more than the name.
- **Find a place** gives each item a folder and a name. Nothing moves before you approve.
- **Keep in Inbox** copies the items to 00 Inbox, and you sort them later.
- **Add to Library** is for books. They go to 00 Inbox, and you can read them immediately.
- **To sort** in the side menu has all the items that wait. If a fact is missing, the app asks you.
- For a book, **To sort** shows the author, the title, and the subject. After your approval, the book goes directly to its subject.
- The app sends the title of a new book to Open Library to find its subject. You can stop this in the Library, Organise.
- If you change a suggestion, the app remembers your folder for related files.

## Folders

- The columns show your files, as in Finder. The last column is a preview.
- Drag an item to a different folder, or select **Edit** to change its name and its folder.
- From the third level, an open folder has tools: a new name, an icon, a color, a different folder, and the Archive.
- An open project has a button that moves it to the Archive. The app asks before each move.
- **Ask AI** (key A) moves files from your own words. You approve the plan first.
- The eye button (key .) shows hidden files.
- **History** has all the changes. You can search in it and undo each change.

## Home and the day

- The grid shows your habits for a week or a month: reading, sleep, exercise, weight, food, journal, and day.
- The activities start something now, for example a new note or a time block.
- **Review the day** (key R) opens one day with four tabs.
- **Day**: select a free time in the ring, a length, and an area, and write a description. Hold Shift to add lengths together. Sleep is in the same ring.
- **Exercise**: kettlebell sets, or other types with minutes. Weight is here too.
- **Food**: write a meal, or paste a photo. The AI estimates the energy and the nutrients. Water has its own field.
- **Journal**: three short questions. One answer continues the streak.
- A time block can have a note, for example for a meeting. The two have links to each other.

## Library

- The Library has your books in subjects with numbers. It opens EPUB and PDF files.
- A new book has the label **New**. You can read it before you sort it. Your notes and your place move with the book.
- **Organise** corrects the names and the subjects of the books that you have, and finds duplicates. You approve each change.
- In a book, select words to highlight them, write a note, look up a word, or ask the AI.
- Highlights and notes are in a Markdown file beside the book.
- The app counts your reading time. Settings, Goals has the daily goal and the focus timer.
- Reading status, Reading List, and history are in the tabs of the Library.

## Notes and Journal

- Notes are plain Markdown files, and Obsidian opens the same files.
- **Edit** shows the format while you write. **Read** shows the finished note.
- Write **[[** and a name to link to a different note or a book.
- The typewriter (key T) is a full-screen page with only your note.
- **Clearer text** (key I) lets the AI write a part again. You see the changes first.
- You can print a note, or save it as a PDF.
- The folder **Journal** in Notes has one note for each day. The app writes its part, and your own text in the note stays.

## Recipes

- Each recipe is a note in Resources, with its links, servings, and nutrients.
- Select **New recipe** (key N) to write one. You can edit each recipe, or delete it to the Archive.
- One click adds a serving to the food of today. The Food tab also suggests recipes while you type.

## AI

- Connect an AI in Settings, AI: a local model, Claude Code, Codex, or an API key.
- A local model keeps all data on your computer.
- Before an online AI gets data, the app asks. **Allow one time** is for one request or one conversation. **Always allow** is for one kind of data and one company.
- Settings, AI shows your answers, and you can remove them.
- The AI only suggests. It can be wrong, so examine its suggestions.

## Other settings

- **Appearance**: Day, Sepia, or Night, and animations. The size of the text is in **Reading**.
- **Side menu**: drag its edge to the left for icons only. Drag one more time to hide it. The key S does the same.
- **Full screen** (key F) stays when you open a different page.
- **Obsidian** (key O) opens your vault. Settings, Apps has the steps.
- **Open** and **Show in Finder** need the bridge. Double-click **Start Chez Moi** in the folder of the app to start it.
`;
