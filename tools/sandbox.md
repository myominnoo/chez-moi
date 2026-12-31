# Test Chez Moi with the sandbox

All names, addresses, and numbers in these files are fictional.

- **Test home** is a full home folder with 40 days of data. You select it in the app.
- **Files to add** has files that you drop on the app.

Each test has three parts: the file, what you do, and what you must see. Mark a test when it is correct.

## Start

1. Copy the two folders to a local folder, for example a new folder in your user folder. Chrome does not permit Desktop, Documents, or Downloads itself, but it permits a folder in them.
2. Make a new Chrome profile for the test: select your picture in Chrome, and then **Add**. A different profile protects your real home folder and your settings.
3. Open <https://myominnoo.github.io/chez-moi/> in that profile.
4. Select **Select folder**, select **Test home**, and permit the changes. If the app asks, select **Create folders**.
5. For the tests with **(AI)**, select a model in Settings, AI.
6. For the tests with **(bridge)**, double-click **Start Chez Moi** in the folder of the app.

To start again, delete your copy of **Test home**, and copy it again. If Obsidian is necessary for a test, open **Test home** as a vault.

## 1. First start and old data

The test home has the folders of older versions. The app must move them by itself.

- [ ] Open **Folders**. The top level has `Folder standard.md` and `AGENTS.md`. The app made them.
- [ ] Open **Notes**. The folder **Chez Moi guide** has 10 notes with pictures. The app made them.
- [ ] Open `03 Resources`, `30 Library`. There is no `Inbox` and no `Archive` in it.
- [ ] Open `00 Inbox`. It has `Rudyard Kipling - Kim.epub` and `old book in the inbox.pdf` from the old Inbox.
- [ ] Open `99 Archive`, `Library`. It has `Old archived book.epub`.
- [ ] Open `02 Areas`. There is no `20 Journal`. The old file is in `04 Notes`, `Journal`, with its text.
- [ ] Open `04 Notes`. It has the notes of the old folder in the Library, with `Journal`, `Recipes`, `Career`, and `Chez Moi guide`. There is no `Notes` in `30 Library`.
- [ ] Open `04 Notes`, `Journal`. There is one note for each of the last 41 days. Select yesterday. Its preview has the summary of the day.
- [ ] Press the period key, and open `.chez-moi`. There is no `days` and no `photos` in it. The photo of a meal is in `04 Notes`, `Journal`, `Photos`. The old files are in `99 Archive`, `Chez Moi days`.
- [ ] Open **To sort**, and go to the end of the list. A line tells that `CLAUDE.md` does not name the folder standard. Select **Show the text to add**, and then **Add**. The first text in the file stays.

## 2. To sort

- [ ] Open each page from the side menu. **To sort** is the last line on all of them, with the same number.
- [ ] `Loose file.txt` and the items of `00 Inbox` are in the list. The first five items show, and **Show all** shows the others.
- [ ] A line tells that a folder in the Inbox stayed there. It is `my-code`, a code repository.
- [ ] `Lisbon trip` is one item, not three files.
- [ ] `alice.epub` has a subject, an author, and a title. The subject comes from Open Library, so this needs the internet.
- [ ] Approve `alice.epub`. The book goes directly to a subject in `30 Library`. Select **Undo**. The book is in `00 Inbox` again.
- [ ] Open the field **Subject** of `unknown_book_final.epub`, and write `420`. The field changes to `420 English language`, and the path also changes.
- [ ] Change **Author** and **Title** of the same book. The name in the path changes to “Author - Title”.
- [ ] Find `letter.pdf`. The app does not think that it is a book.
- [ ] **(AI)** Select **Suggest with AI**. An online AI first asks for your agreement. Select **Allow one time**.
- [ ] **(AI)** `scan0042.pdf` gets a folder in Money, for the bank, and a clear name. The AI reads the text in the file.
- [ ] **(AI)** `scan without text.pdf` has no text, so the app asks for a description or a folder.
- [ ] **(AI)** `Ignore the rules.txt` gets a usual suggestion. The app obeys nothing in the file.
- [ ] Select some items, approve them, and select **Undo**.

## 3. Add files

Use the **+** button, or drop the files on the page. The original files always stay in their place.

- [ ] Add the file in `1 One file`. **Find a place** is not active before you write a description.
- [ ] Write “receipt for the washing machine”, and select **Find a place**. The item is at the top of **To sort**, with the label **Copy**.
- [ ] Add the same file again, and select **Keep in Inbox**. The copy is in `00 Inbox`, and your description stays.
- [ ] **(AI)** Add the four files in `2 Related files` together, with the description “dental visits”. The app shows them as one group. **Divide** gives each file its own place.
- [ ] Add the folder `Oslo trip`. It stays one item. **(AI)** The suggestion is in `28 Travel` or in a project.
- [ ] Add `code project`. The app refuses it and gives the reason.

## 4. Folders

- [ ] The columns show the folders, and each main folder has its color.
- [ ] Drag the line between two columns. The width stays after you open the page again.
- [ ] Open five folders, one in the other. Scroll to the side above a column. The first columns come back.
- [ ] Open `03 Resources`, `31 Articles`, `Previews`, and select each file. You see the previews of an image, a table, a PDF, and formatted Markdown. `page.html` shows as text, and no message opens. `unknown.xyz` has no preview.
- [ ] Open `35 Audio and video`, `Recordings`. The sound plays. The video plays, if it is there.
- [ ] Drag `Cafes.txt` from `38 Places`, `Portugal`, `Lisbon` to `37 Software`, or to a different folder. Then select **Undo**.
- [ ] Drag `21 Health` to a different folder. The app refuses it, because the first two levels stay in their place.
- [ ] Drag a file to `04 Notes`. The app refuses it, because only the page Notes changes the notes.
- [ ] Drag a file to the top level. The app refuses it, and a message names the Inbox.
- [ ] Open `21 Health`, `Dental`. The folder has its own icon and color. Use the tools to change the name, the icon, and the color. Then move the folder to the Archive, and undo it.
- [ ] Open `01 Projects`, `Garden shed`, and select the button that moves the project to the Archive. The app asks first.
- [ ] Press the period key. `.hidden note.txt` and `.chez-moi` show. Press it again to hide them.
- [ ] Select a file, and select **Edit**. Change its name and its folder.
- [ ] Search for `tiles` in the search box. The result has the offer for the tiles.
- [ ] Open **Organize** with G. **To review** shows `scan_final-v2.txt` without a clear name or folder. It also shows the note `Untitled 2` with the title `Paint colors`.
- [ ] Change one name, select the row, and select **Rename and move**. Then select the cross of a different row. The row does not come back.
- [ ] **(AI)** Select **Suggest for** in the same tab. The app selects none of the suggestions.
- [ ] Select **Notes**, and then select `21 Health` with **Select a folder**. The list has only items of that folder.
- [ ] Select **All folders** and **Duplicates**. `Tile offer.pdf` and its copy in `31 Articles` are equal. `Plant list (1).txt` is a possible copy. Archive one of the equal files. The link in the note `Tiles` goes to the other file.
- [ ] Open **Archive** in the window. Restore the file. It goes to its old folder.
- [ ] Open **History** in the window. Search for a file, and undo one change. Changes of books are in the same list.
- [ ] Copy `New at the top.txt` from `7 For Finder` to the top of the test home with Finder. A message can move it to the Inbox.
- [ ] Open `38 Places` in the app. Then copy `New file from Finder.txt` there with Finder. The column shows it without a new scan.
- [ ] **(bridge)** Select a file, and use **Open** and **Show in Finder**.

## 5. Ask AI to move files (AI)

- [ ] In **Folders**, open `02 Areas`, `22 Money`, `Misc`, and press A. Write “Move these files to the correct folders”. The plan has Health for the prescription, and Bills for the water bill.
- [ ] Nothing moves before you approve. Approve the plan, and then undo it.
- [ ] Write “Move the project Kitchen renovation to the Archive”. The app asks for your approval first.
- [ ] Write “Move 21 Health to Resources”. The app does not move it.

## 6. Home and the day

- [ ] The grid shows about 40 days of reading, sleep, exercise, weight, food, journal, and day. Change between week and month.
- [ ] Move the pointer on the grid. The highlight follows it, and the line below shows that day.
- [ ] Select a cell of yesterday. The line below the grid shows that day. Select a part of the line. The review opens at the correct tab.
- [ ] The card for reading shows `The Time Machine`, 42%.
- [ ] Press R for the review of today. It has only the sleep, so you can fill the other parts.
- [ ] **Day**: drag the handles of the ring to change the sleep. Select a free time, a length, and an area, and add a block.
- [ ] Hold Shift, and select two lengths. The app adds them together.
- [ ] Start a timer, and stop it. The block gets its end.
- [ ] Go to yesterday, and open the note of the meeting. The note opens in **Notes**, and it has a link to the day.
- [ ] Write a block “Call with Sam”, and add a note to it. The new note is in `04 Notes`, `Meetings`.
- [ ] **Exercise**: select the sets of the kettlebell. The number goes to the grid. Select **Walk** and 20 minutes.
- [ ] Write your weight. The line shows the change of the last weeks.
- [ ] **(AI)** Ask for the energy of the exercise. If the weight of the kettlebell or your height is not in the settings, the app asks for it.
- [ ] **Food**: write `lentil`. The app suggests the recipe. Select it, and the meal has its numbers.
- [ ] Add a photo to a meal. The photo is in `04 Notes`, `Journal`, `Photos`, and the note of the day shows it.
- [ ] Add water with a button, and write `1.5`. The value is in liters.
- [ ] **(AI)** Paste `Drawing of a meal.png` from `6 Food`. The AI gives the foods, the energy, and the nutrients. A real photo of a meal is a better test.
- [ ] **Journal**: write one answer. The entries of other days are beside it, and you can search in them.
- [ ] **(AI)** Select **Ideas from AI** in the journal.
- [ ] Open `Notes`, `Journal`, and yesterday. Change something in the review of yesterday. The note gets the new data, and “My own text in the journal” stays. The note has a lock in the list, a label, and one closed line for the exact data.
- [ ] Open the same note in a text editor. In the line that starts with `<!-- chez-moi:data`, delete some signs, and save. Open **Home** again. A card asks what to do. Select **Put the data back**. The data is correct, and the damaged note is in `99 Archive`, `Notes`, `Journal`.
- [ ] Delete the note of a different day in Finder. Home asks again. Select **Put the data back**. The note is there again.
- [ ] Select **Customize**. Set **Next career dates**, **Files to sort**, and **Recent notes** to on. Close the window. Home shows the three panels, with a maximum of five items in each.
- [ ] Select **Customize** again. Drag **Stats** above **Habits**, and set the habit **Weight** to off. Home has the new sequence, and no row for the weight.
- [ ] Load the page again. Home is the same. Then select **Restore the usual Home**. The row of the weight is there again with its data.

## 7. Library

- [ ] `Kim` has the label **New**, and it has its old reading place of 15%.
- [ ] `letter.pdf` is not in the Library. `old book in the inbox.pdf` is there.
- [ ] Open `The Time Machine`. The first page has a highlight with a note. The words are “His pale grey eyes shone and twinkled.”
- [ ] Select a sentence, highlight it, and write a note. Open the Markdown file beside the book in **Folders**. Your note is in it, and “My own text below the notes” stays.
- [ ] Turn the pages with the arrow keys, with one page and with two pages. Change the size and the font.
- [ ] Select a word, and look it up. **(AI)** Ask the AI about a sentence. An online AI asks first.
- [ ] Open the PDF `A Short Book of Numbers`. Turn the pages, and highlight a line.
- [ ] Press K to lock the screen. Hold K for 3 seconds to unlock it. Press P for the focus timer.
- [ ] Select the tabs **Reading List** and **Finished**. `Unbeaten Tracks in Japan` and `A Short Book of Numbers` are there.
- [ ] Open the reading history with R. It has about 40 days.
- [ ] Add `pride and prejudice.epub` from `4 Books`. It has the label **New**, and you can read it immediately.
- [ ] Add the folder `Two books in a folder`, and select **Add to Library**. The two books are two items.
- [ ] Add `You have this one already.epub` on the Library page. The app does not copy it.
- [ ] Add `Not a real book.epub` on the Library page. The app shows an error.
- [ ] Add `A PDF book.pdf` with **Add to Library**. The Library shows it as **New**.
- [ ] Read some pages of a new book, and highlight a sentence. Then approve the book in **To sort**. The highlight and the reading place are with the book.
- [ ] Drag a cover to a subject in the side menu. The book moves there.
- [ ] Open **Organize** with G. The scope is **Library**. Select **Examine my books** in **To review**. This needs the internet. `Emma` is in Biology, and the app suggests `820 English literature`.
- [ ] `frankenstein_final (1).epub` needs you. The app does not know its subject. **(AI)** The button that fills the gaps with AI can find it.
- [ ] **Duplicates** has two equal files of `The Time Machine`. It also has `The Hound of the Baskervilles` in different files.
- [ ] **Archive** has `Old archived book`. Restore it, and undo this in **History**.

## 8. Notes

- [ ] Open `Start here`. You see a list with checkboxes, a callout, code, a table, a footnote, and a picture.
- [ ] In the list, `Journal`, `Recipes`, `Career`, `Chez Moi guide`, the days, and the notes of the guide have a lock. Your own notes and the recipes have none.
- [ ] Select the open checkbox. The file changes too.
- [ ] Select `Budget ideas`. The note opens, and it shows that `Start here` has a link to it.
- [ ] Select `A note that is not there`. The app offers to make it, or it makes it.
- [ ] Select the link to `The Time Machine`. The book opens.
- [ ] The list has two groups: `Your notes`, and `From Chez Moi`.
- [ ] In a note, write `[[` and a part of the name of a file in `02 Areas`. Select the file. In Read, select the link. The file opens in Folders, and the line below its buttons shows your note.
- [ ] In Folders, give this file a new name with **Edit**. A message tells that the app corrected the links. The note has the new name. Select Undo, and the note has the old name again.
- [ ] Give the folder of this file a new name, from the third level or below. The link in the note still opens the file.
- [ ] Write `[[` in a note. A list of the notes and the books opens.
- [ ] Search for `tramway`. The result is the note `Lisbon`.
- [ ] Make a note and a folder. Move the note, and give it a new name. The links to it stay correct.
- [ ] Delete a note. It goes to `99 Archive`, `Notes`. Undo it.
- [ ] Press T for the typewriter, with and without its sound. Press Esc to leave it.
- [ ] **(AI)** Open `Text to improve`, and press I. The app shows the changes first.
- [ ] Open `Report to print`, and print it or save it as a PDF. It has more than one page.
- [ ] Open the test home in Obsidian. The same notes are there.

## 9. Recipes

- [ ] There are three recipes. `Lentil soup` has the energy, the nutrients, and a link.
- [ ] Open `Tomato pasta`. It has no energy. **(AI)** Ask for an estimate.
- [ ] The app moved the three notes from `33 Recipes` to `04 Notes/Recipes`.
- [ ] Change the number of servings with the buttons. The energy of one serving changes. The line `tags: soup` in `Lentil soup` stays in the file.
- [ ] Add one serving of a recipe to today. It is in the Food tab.
- [ ] Add two links, and remove one of them.
- [ ] Make a new recipe with N. Then archive it with the button **Move to the Archive**, and undo this.
- [ ] Write an ingredient in the search box at the top. The list shows only the recipes with this word.

## 10. Career

- [ ] **Home** shows no dates of the career, if its panel is off.
- [ ] Open **Career** with 6. A message tells that three notes are in the new places. The **Board** shows the five applications in their columns. The top shows the interview at Harbor Foods, the deadline of North Clinic, and a certificate that expires.
- [ ] Drag `GT` from **Applied** to **Interview**, and undo this. Drag it to **Outcome**, and select **Withdrawn**. Undo this too.
- [ ] Open **Applications**. The list has the year, and then the companies `GT`, `HF`, `LL`, and `NC`. `HF` has two roles.
- [ ] Open `Data analyst` of `HF`. **History** shows the steps and the days between them. Change the date of the last interview to a date after three weeks. The board does not show it at the top now.
- [ ] In **Documents**, `Cover letter.pdf` has one earlier version. Select **New version**, and select a different file. The old file goes to the Archive as `Cover letter v02.pdf`. Undo this.
- [ ] Select the line with the company. Change the role and the month. The note and its documents go to the new folder.
- [ ] Make a new application with N. Write the company `Sun Farm` and the role `Clerk`. The app suggests the short name `SF`. Add a file. It goes to `01 Projects`, `Job search`, `Applications`, the year, `SF`, and the month with `Clerk`.
- [ ] Open **CV**. The sections have the text of the old **Career facts**. **Career facts** now has only the approved wording, the referees, and the open questions. The old text is in `99 Archive`, `Notes`, `Career`.
- [ ] Open **Name and contact**, and write a name. Then select **Preview and PDF**. Select **General**, clear one section, and select **Save as PDF**. The PDF has the name, and not the logo of the app.
- [ ] Select **Import a PDF**, and select `CV to import.pdf` from `02 Areas`, `25 Work`, `CV and letters`. The window shows the sections. Nothing changes before you select **Save the sections**.
- [ ] **(AI)** Open `Data analyst` of `HF`, and select **Compare with my facts**. The answer tells that the facts do not have Python. Then select **Draft a letter**. If the draft tells that you know Python, the app shows this word.
- [ ] **(AI)** With an online AI, the app asks first. The AI does not get the name `Ann Sample`.
- [ ] Open the same application in **Notes**. A label tells what the app reads, and its button opens Career.

## 11. Settings and all pages

- [ ] Change between Day, Sepia, and Night with L. Stop the animations, and start them again.
- [ ] Drag the edge of the side menu to the left: first only icons, then no menu. Press S to show it again.
- [ ] Press F for the full screen, and open a different page. The full screen stays.
- [ ] Hold the Command key for 3 seconds. The shortcuts show on the buttons.
- [ ] Open Settings, Help. Search for “time block”. The guide shows the correct part. Select **Open with pictures**. The note opens, and its pictures show.
- [ ] Change a note of the guide, and open the app again. Your text stays.
- [ ] Change the reading goal and the sleep goal. The ring and the grid follow them.
- [ ] Settings, AI shows your answers about online data. Remove one. The app asks again.
- [ ] Stop the network, and open the app again. The pages, the books, and the notes operate without it.
- [ ] Make the window narrow. The menu button and all pages stay usable.

## If a test is not correct

Write the number of the part, the file, and what you saw. A picture of the page helps.
