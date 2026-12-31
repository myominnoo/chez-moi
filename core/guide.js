// The guide to all the features. Settings, Help shows the text. The app also writes it as notes with pictures (core/guidebook.js).
// Change it when a feature changes. tools/pictures.py makes the pictures again, and it stops if a step has no place in its picture.
// One part: { name, note: the title of its note, text, pictures: [[file, title, steps]] }. The numbers in a picture are the numbers of its steps.
export const GUIDE_DIR = 'Chez Moi guide';
export const GUIDE = [
  {
    name: 'Start',
    note: '00 Start here',
    text: `- Select one home folder in Chrome or Edge on a computer. The app makes the main folders in it.
- The side menu has Home, Folders, Library, Notes, Recipes, Career, and To sort. The keys 1 to 6 open the first six.
- The **+** button is on all pages. You can also drop files on any page.
- Hold the Command key for 3 seconds (Ctrl on Windows) to see the shortcuts of the page.
- **Customize** on Home selects the shortcuts, the panels, and the habits that show there. Panels of other pages are off at the start, for example the career dates and the recent notes.
- Your files stay on your computer. The app never deletes a file and never replaces one. Removed items go to **99 Archive**.
- The guide has a note with pictures for each part. The notes are in Notes, in the folder **Chez Moi guide**.`,
    pictures: [
      ['home', 'The Home page', [
        'The side menu opens the pages. The keys 1 to 6 do the same.',
        'The search finds files, books, notes, recipes, and applications.',
        'These buttons open Obsidian, the settings, and the light.',
        'The + button adds files and books on each page.',
        'The shortcuts start something now, for example a note or a meal.',
      ]],
      ['hints', 'The shortcuts on the page', [
        'Hold the Command key for 3 seconds. Each button shows its key.',
        'On Home, press R to review the day.',
      ]],
      ['customize', 'Customize Home', [
        'Open Settings, Home, or select **Customize** on Home.',
        'Drag a row to change the sequence. You can also select the handle and use the arrow keys.',
        'A switch shows or hides an item. The app keeps its data.',
      ]],
      ['narrow', 'A narrow window', [
        'This button opens the side menu.',
        'The + button stays on the page.',
      ]],
    ],
  },
  {
    name: 'The main folders',
    note: '01 The main folders',
    text: `- **00 Inbox**: new files and new books that wait for a place. Put all new items here, also when you use Finder.
- **01 Projects**: work with a goal and an end, for example Home purchase or Job search.
- **02 Areas**: parts of your life without an end, for example Health, Money, and Home.
- **03 Resources**: material for later, for example Articles, Guides, and Recipes. The Library is here too.
- **04 Notes**: your notes, your recipes, your career, and the Journal. The app does not sort files into it.
- **99 Archive**: completed and removed items.
- The top level is locked. Its files and the folders of the first two levels stay in their place.
- The file **Folder standard.md** has the subjects, the folders in them, and the rules for names. You can change it in a text editor. In Folders, its preview shows the lines that the app cannot use.
- The hidden folder **.chez-moi** has the settings, the history, and the reading data of the app. Do not change it.`,
    pictures: [
      ['top', 'The main folders in Folders', [
        'These are the main folders. Each one has its color.',
        'A main folder has subjects. Most subjects have a number.',
        'The app and AI tools read the rules in this file.',
      ]],
    ],
  },
  {
    name: 'Add and sort files',
    note: '02 Add and sort files',
    text: `- Select **+**, add files or folders, and write a short description. The AI uses the description more than the name.
- **Find a place** gives each item a folder and a name. Nothing moves before you approve.
- **Keep in Inbox** copies the items to 00 Inbox, and you sort them later.
- **Add to Library** is for books. They go to 00 Inbox, and you can read them immediately.
- **To sort** is the last line of the side menu on all pages. It has all the items that wait, and it shows their number. If a fact is missing, the app asks you.
- For a book, **To sort** shows the author, the title, and the subject. After your approval, the book goes directly to its subject.
- The app sends the title of a new book to Open Library to find its subject. You can stop this in **Organize**, with the scope Library.
- If you change a suggestion, the app remembers your folder for related files.`,
    pictures: [
      ['add', 'Add files', [
        'These are your files. The original files stay in their place.',
        'Write what the files are. A short description is sufficient.',
        '**Find a place** gives each file a folder and a name.',
        '**Keep in Inbox** saves the files, and you sort them later.',
        '**Add to Library** is for books.',
      ]],
      ['sort', 'Sort a file', [
        'Select **Suggest with AI** to get a folder and a name.',
        'This is the new place of the file. Nothing moves yet.',
        'Change the folder here if it is not correct.',
        'Change the name here.',
        '**Approve** moves the selected files. You can undo this.',
      ]],
      ['book', 'Sort a book', [
        'The new place has the subject, the author, and the title.',
        'Write a number or a word to find a different subject.',
        'Correct the author and the title here.',
      ]],
    ],
  },
  {
    name: 'Folders',
    note: '03 Folders',
    text: `- The columns show your files, as in Finder. The last column is a preview.
- Drag an item to a different folder, or select **Edit** to change its name and its folder.
- From the third level, an open folder has tools: a new name, an icon, a color, a different folder, and the Archive.
- An open project has a button that moves it to the Archive. The app asks before each move.
- **Ask AI** (key A) moves files from your own words. You approve the plan first.
- The eye button (key .) shows hidden files.
- **Organize** (key G) is the same window on all pages. Select a folder at the top to look only in that folder.
- **To review** compares your files with the folder standard and the rules for names. It also finds notes without a title and links that lead to no file.
- **Duplicates** finds equal files and possible copies. The other copies go to the Archive, and the links go to the file that you keep.
- **Archive** has the items that you do not use now. You can restore each one.
- **History** has all the changes of files and books. You can search in it and undo each change.`,
    pictures: [
      ['columns', 'The columns', [
        'Select a folder to open it in the next column.',
        'The path shows where you are.',
        'The last column shows a preview of the file, and the notes that link to it.',
        '**Edit** changes the name and the folder.',
        'The eye button shows hidden files.',
      ]],
      ['tools', 'The tools of a folder', [
        'Change the name.',
        'Change the icon.',
        'Change the color.',
        'Move the folder.',
        'Move it to the Archive.',
      ]],
      ['ask', 'Ask AI to move files', [
        'Write what you want in your own words.',
        'The plan shows each file and its new folder.',
        'Nothing moves before you select this button.',
      ]],
      ['review', 'Organize your files', [
        'Select all folders, the Library, Notes, or one folder.',
        'The new name and the new folder are here. You can change them.',
        'The cross keeps the file as it is. The app does not suggest this again.',
        'Nothing moves before you select this button.',
      ]],
      ['twins', 'Find duplicates', [
        'All the data in these files is the same.',
        'Select the file that you want to keep.',
        'The other file goes to the Archive.',
      ]],
      ['history', 'History', [
        'Search for a file or a folder.',
        'Each row is one change, with the old place and the new place.',
        '**Undo** moves the files back.',
      ]],
    ],
  },
  {
    name: 'Home and the day',
    note: '04 Home and the day',
    text: `- The grid shows your habits for a week or a month: reading, sleep, exercise, weight, food, journal, and day.
- The shortcuts start something now, for example a new note or a time block.
- **Review the day** (key R) opens one day with four tabs.
- **Day**: select a free time in the ring, a length, and an area, and write a description. Hold Shift to add lengths together. Sleep is in the same ring.
- **Exercise**: kettlebell sets, or other types with minutes. Weight is here too.
- **Food**: write a meal, or paste a photo. The AI estimates the energy and the nutrients. Water has its own field.
- **Journal**: three short questions. One answer continues the streak.
- A time block can have a note, for example for a meeting. The two have links to each other.
- The app keeps all this in the Journal note of the day. If a note is damaged or is not there, Home asks what to do. It can put the last good copy back.`,
    pictures: [
      ['habits', 'The habits', [
        'Each row is a habit, and each column is a day. Select a cell to see that day.',
        'Change between a week and a month.',
        'This number counts the days in a row with the goal.',
        'This part tells about the selected day. Select a habit to change it.',
        'The stats show the week or the month.',
      ]],
      ['day', 'Review the day: Day', [
        'The ring has 24 hours, with your sleep and your time blocks.',
        'Select a length. Hold Shift to add lengths together.',
        'Select an area, and write what you did.',
        '**Add** puts the block in the day.',
        'The timeline shows the day from the morning to the evening.',
      ]],
      ['exercise', 'Review the day: Exercise', [
        'Select the type of exercise.',
        'For the kettlebell, select the repeats and the sets.',
        'Select an exercise each time you complete a set.',
        'Write your weight here.',
      ]],
      ['food', 'Review the day: Food', [
        'Write what you ate, or paste a photo.',
        'Each meal shows its foods and an estimate of the energy.',
        'You can correct the number.',
        'Add water in liters.',
        'The nutrients of the day are here.',
      ]],
      ['journal', 'Review the day: Journal', [
        'Write a short answer to each question.',
        'The AI can give you ideas.',
        'Your entries of other days are here, and you can search in them.',
      ]],
    ],
  },
  {
    name: 'Library',
    note: '05 Library',
    text: `- The Library has your books in subjects with numbers. It opens EPUB and PDF files.
- A new book has the label **New**. You can read it before you sort it. Your notes and your place move with the book.
- **Organize** (key G) opens with the scope Library. It corrects the names and the Dewey subjects of your books. You approve each change.
- In a book, select words to highlight them, write a note, look up a word, or ask the AI.
- Highlights and notes are in a Markdown file beside the book.
- The app counts your reading time. Settings, Goals has the daily goal and the focus timer.
- Reading status, Reading List, and history are in the tabs of the Library.`,
    pictures: [
      ['library', 'The books', [
        'Continue the last book.',
        'Your reading time of today, and the streak.',
        'Show the Reading List, or the books that you finished.',
        'Select a subject to see only its books.',
        'A new book has this label until you sort it.',
      ]],
      ['reader', 'Read a book', [
        'Press the arrow keys to turn the pages.',
        'The contents of the book.',
        'Change the size of the text and the look of the page.',
        'The bar shows your place in the book.',
      ]],
      ['highlight', 'Highlight and write notes', [
        'Select words in the book to open this menu. Select a color to highlight them.',
        'Write a note, ask the AI, look up a word, or copy.',
        'This panel has your notes on the page and your notes about the book.',
      ]],
      ['organize', 'Organize the books', [
        '**To review** finds books with a wrong name or a wrong subject.',
        'The new name and the new subject are here. You can change them.',
        'Select this button to move the selected books.',
      ]],
      ['reading', 'Reading history', [
        'The reading time of each day.',
        'The time for each book.',
      ]],
    ],
  },
  {
    name: 'Notes and Journal',
    note: '06 Notes and Journal',
    text: `- Notes are plain Markdown files in **04 Notes**, and Obsidian opens the same files.
- **Edit** shows the format while you write. **Read** shows the finished note.
- Write **[[** and a name to link to a different note, a book, or each other file in your folders. A link to such a file opens it in Folders.
- If you move a file or change its name in Chez Moi, the app corrects the links to it in all your notes. This is also true for a folder.
- The list has two groups: your notes, and the notes from Chez Moi.
- Drag the line between the list and the note to change their widths.
- The typewriter (key T) is a full-screen page with only your note.
- **Ask AI** (key I) answers a question about the note, or about the part that you selected. You can add the answer to the note.
- The three buttons above the question field suggest a clearer text. You see the changes first.
- You can print a note, or save it as a PDF.
- A lock in the list marks a file or a folder that the app makes: the Journal and its days, the folders Recipes and Career, and this guide.
- Select the icon of a folder to change it. Double-click a folder to change its name.
- The folder **Journal** in Notes has one note for each day. It is a system file with a lock in the list, because it has the data of the day. The app writes the part with a background. Your own text outside that part stays.
- To change the data of a day, use the review. Do not rename, move, or delete a note with a lock.
- A label at the top of a note tells that the app writes it or reads it, and what a change does.`,
    pictures: [
      ['notes', 'Read a note', [
        'The folders and the notes. Select one to open it.',
        'Make a new folder or a new note.',
        'Select a link to open a note, a book, or a file.',
        'Change between **Read** and **Edit**.',
        'The notes that have a link to this note. Select **more** to see all of them.',
      ]],
      ['edit', 'Write a note', [
        'The tools change the format of the selected words.',
        'The text shows its format while you write.',
        'Write two square brackets to see the notes, the books, and the files.',
      ]],
      ['typewriter', 'The typewriter', [
        'The page has only your note. The line that you write stays in the center.',
        'Press Esc, or select this button, to go back.',
      ]],
      ['refine', 'Ask AI about a note', [
        'Select a style for a clearer text.',
        'The old words and the new words show here.',
        'The note changes only after you select this button.',
        'Or ask a question.',
      ]],
    ],
  },
  {
    name: 'Recipes',
    note: '07 Recipes',
    text: `- Each recipe is a note in **04 Notes / Recipes**, so you see it in Notes and in Obsidian too.
- The names are at the left, and the open recipe is at the right. The app saves each change itself.
- Select **New recipe** (key N) to write one. The buttons below the name add it to today, open it in Notes, or move it to the Archive.
- The search box at the top finds a recipe by its name or by an ingredient.
- **Servings** is the number of portions that the full recipe makes. If you change it, the energy of one serving changes, and the ingredients stay the same.
- **Add to today** puts one serving in the food of today. The Food tab also suggests recipes while you type.`,
    pictures: [
      ['recipes', 'The page Recipes', [
        'The names of the recipes. The search box at the top finds them.',
        'The number of servings.',
        'Each link is separate. The button adds one more.',
        'The energy and the nutrients of one serving. The AI estimates them.',
        'Write the ingredients and the steps, as in Notes.',
        'Add one serving to the food of today.',
      ]],
    ],
  },
  {
    name: 'AI',
    note: '08 AI',
    text: `- Connect an AI in Settings, AI: a local model, Claude Code, Codex, or an API key.
- A local model keeps all data on your computer.
- Before an online AI gets data, the app asks. **Allow one time** is for one request or one conversation. **Always allow** is for one kind of data and one company.
- Settings, AI shows your answers, and you can remove them.
- The AI only suggests. It can be wrong, so examine its suggestions.`,
    pictures: [
      ['ai', 'Connect an AI', [
        'Select the model for all parts of the app.',
        'This part tells where your data goes.',
        'The answers that you gave about online AI.',
      ]],
      ['consent', 'The question before data goes online', [
        'The question names the company and the data.',
        'This answer is for one request only.',
        'This answer is for the same kind of data and the same company.',
      ]],
    ],
  },
  {
    name: 'Other settings',
    note: '09 Settings and shortcuts',
    text: `- **Appearance**: Day, Sepia, or Night, and animations. The size of the text is in **Reading**.
- **Side menu**: drag its edge to the left for icons only. Drag one more time to hide it. The key S does the same.
- **Full screen** (key F) stays when you open a different page. In Notes, all the tools stay too.
- **Obsidian** (key O) opens your vault. Settings, Apps has the steps.
- **Open** and **Show in Finder** need the bridge. Double-click **Start Chez Moi** in the folder of the app to start it.`,
    pictures: [
      ['settings', 'The settings', [
        'Select a group of settings.',
        'Select Day, Sepia, or Night.',
        'Stop or start the animations.',
      ]],
      ['help', 'Search the help', [
        'Write a word to find it in the guide and in the shortcuts.',
        'The guide has the same parts as these notes.',
        'This button opens the note with pictures.',
      ]],
    ],
  },
  {
    name: 'Career',
    note: '10 Career',
    text: `- Career has three views: **Board**, **Applications**, and **CV**.
- **Board** has one column for each status, and the column Outcome for the applications that have ended. Drag a card to a different column, or press Shift and an arrow key. The app adds the date of today to the history.
- Select **New application** (key N) for each job. Write the company, the role, and the month. The app suggests a short name for the company, for example HF for Harbor Foods, and you can change it.
- **Applications** has the years and the companies at the left. Each role has its own note, also when two roles are at the same company in the same month. Put the text of the job in “Job description”.
- **History** shows each step with its date, and the days between the steps. You can change a date, remove a step, and add more interviews.
- **Documents** shows the files of the application. **New version** puts a new file in place of the old one, and the old one goes to the Archive with a number.
- **CV** has one note for each section. Write “### Role (May 2024 – Present)” for an entry, and write its place in the next line. Select if a section shows in the **Academic** CV, in the **General** CV, or in both.
- **Preview and PDF** shows the CV, and saves it as a PDF with your name. An application can have its own selection of sections. **Import a PDF** reads the sections of a CV that you have. Read the text before you save it.
- The AI can compare a job with your CV, and draft a letter or a CV. It does not get your name and contact details, or the parts “Referees” and “Open questions” of **Career facts**. The app shows the skills and the numbers of a draft that your facts do not have. Read all of a draft before you use it.
- The top of the board shows a deadline, an interview, or the end of a certificate in the next 14 days. For a certificate, write “expires 2027-06-30” in its line.
- All is in **04 Notes / Career**, so you see it in Notes and in Obsidian too.`,
    pictures: [
      ['board', 'The board', [
        'The three views.',
        'The next dates.',
        'Drag a card to a different column to change its status.',
        'The applications that have ended.',
      ]],
      ['career', 'An application', [
        'The years, the companies, and the roles.',
        'Change the company, the role, the month, or the deadline.',
        'Select the status.',
        'The documents, with their earlier versions.',
        'The history. You can change each date.',
      ]],
      ['cv', 'The CV', [
        'Select a type, or select the sections yourself.',
        'The page as it is in the PDF.',
        'Save the PDF.',
      ]],
    ],
  },
];
const INTRO = 'The app writes these notes, and a new version updates them. If you change a note, the app keeps your text and stops the updates of that note. Settings, Help has the same guide without pictures.';
// The text of one note. The first note has links to all the others.
export function guideNote(part) {
  const first = part === GUIDE[0], shots = part.pictures.map(([file, title, steps]) => `## ${title}\n\n![${title}](Pictures/${file}.webp)\n\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
  return [first && INTRO, part.text, first && `## The parts\n\n${GUIDE.slice(1).map(p => `- [[${p.note}|${p.name}]]`).join('\n')}`, ...shots, !first && `Back to [[${GUIDE[0].note}]].`].filter(Boolean).join('\n\n') + '\n';
}
