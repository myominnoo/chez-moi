// The Settings window. It is the same on all pages, so its HTML is here and not in a page.
// Each control starts where its setting is: look.js, goals.js, aipage.js, prompts.js, plain.js, lookup.js, obsidian.js, settings.js.
import { icon as u } from './dom.js';
const part = (id, sign, name) => `<button data-part="${id}">${u(sign)}<span>${name}</span></button>`;
// The start of a collapsible panel. Only one panel of a group is open.
const fold = (group, name, open) => `<details name="${group}"${open ? ' open' : ''}><summary><span>${name}</span>${u('chevron-down')}</summary><div>`;
const icon = new URL('../icons/icon-192.png', import.meta.url).href;
document.body.insertAdjacentHTML('beforeend', `
<dialog id="settings" class="dialog settings" aria-labelledby="set-title">
  <nav class="settings-nav" aria-labelledby="set-title"><h2 id="set-title">Settings</h2>
    ${part('look', 'a-large-small', 'Appearance')}${part('home', 'house', 'Home')}${part('folders', 'folder', 'Folders')}${part('reading', 'book-open', 'Reading')}${part('notes', 'notebook-pen', 'Notes')}${part('goals', 'target', 'Goals')}
    ${part('ai', 'sparkles', 'AI')}${part('apps', 'external-link', 'Apps')}${part('help', 'circle-question-mark', 'Help')}${part('about', 'info', 'About')}
  </nav>
  <div class="settings-main">
    <div class="bar"><button class="settings-back" aria-label="All settings" title="All settings">${u('chevron-left')}</button><h2 id="set-name" class="settings-name"></h2></div>
    <div class="settings-body" tabindex="0" role="group" aria-labelledby="set-name">
    <section data-page="look">
      <fieldset><legend>Light</legend><div class="seg swatches" data-set="theme"><button value="auto">${u('sun-moon')}Auto</button><button value="light">Day</button><button value="sepia">Sepia</button><button value="dark">Night</button></div></fieldset>
      <div id="auto-light"><fieldset><legend>Change to Night</legend><div class="seg pairs" data-set="when"><button value="both">System or sunset</button><button value="system">System</button><button value="sunset">Sunset</button><button value="times">Set times</button></div></fieldset>
        <div id="auto-times"><label>Night starts <input type="time" data-time="from"></label><label>Night ends <input type="time" data-time="to"></label></div><p id="auto-say" class="soft"></p></div>
      <fieldset><legend>Animations</legend><div class="seg" data-set="motion"><button value="on">On</button><button value="off">Off</button></div></fieldset>
      <p class="soft">This is for all pages, and for the pages of a book. If Reduce Motion is on in your computer, the app has no animations.</p>
    </section>
    <section data-page="home">
      <p>Select what the Home page shows. To change the sequence, drag a row, or select its handle and use the arrow keys. An item that is off keeps its data.</p>
      <div class="folds">
      ${fold('set-homes', 'Shortcuts', true)}<div id="home-shortcuts"></div></div></details>
      ${fold('set-homes', 'Panels')}<p>A panel with nothing to show takes no space.</p><div id="home-panels"></div></div></details>
      ${fold('set-homes', 'Habits')}<p>These are the rows of the grid and of the stats.</p><div id="home-habits"></div></div></details>
      </div>
      <button id="home-reset" type="button" class="quiet">${u('undo-2')}Restore the usual Home</button>
    </section>
    <section data-page="folders">
      <h3>Home folder</h3>
      <div class="tile">${u('house')}<div><b id="set-home"></b><p>The app keeps all its data in <code>.chez-moi</code> in this folder.</p></div><button class="quiet" id="change">Select</button></div>
      <div class="folds">
      ${fold('set-dirs', 'Folder numbers')}<p>The AI selects one of these folders, and the app makes the folder when the first file goes there. You can change the name of a folder. Keep its number, and the AI uses your name. To change this list, change <b>Folder standard.md</b> in the home folder.</p><dl id="numbers"></dl></div></details>
      ${fold('set-dirs', 'Sorting')}<p>Each AI gets the same rules. The AI gives the facts, and the app makes the path. To change the rules, change <b>Folder standard.md</b> in the home folder.</p><ol class="rules"><li>Related files go in one folder. For example, an invoice from a dentist goes with the dentist.</li><li>The type of the document goes in the file name.</li><li>Folders for all kinds of documents, such as Receipts, are only for files that have no specific subject.</li><li>If a fact is missing, or if two folders fit equally, the app asks you.</li><li>When you change a suggestion, the app remembers your folder for the next related file. The list is at the end of <b>Folder standard.md</b>.</li><li>Claude Code and Codex get the same rules from <b>CLAUDE.md</b> and <b>AGENTS.md</b> in the home folder.</li></ol></div></details>
      ${fold('set-dirs', 'File names')}<p>Each AI gets the same rules, and the app applies them to each suggestion. An example is <b>2024-03-15 Bank statement.pdf</b>. These are the usual rules. To change them, change <b>Folder standard.md</b> in the home folder.</p><ol class="rules"><li>The date is first, if the old name or your description has one.</li><li>The title is next. It says what the file is, and only the first word and names have a capital letter.</li><li>Names and numbers with a meaning stay. Codes, “_”, and “copy” go away.</li><li>Notes, and files that a note links to, keep their names. Books have the author and then the title.</li></ol></div></details>
      </div>
      <h3>Library folder</h3>
      <div class="tile">${u('library')}<div><b id="set-folder"></b><p id="set-count"></p></div><button id="set-dir" class="quiet" data-dir><span></span></button></div>
      <p id="set-saved"></p>
    </section>
    <section data-page="reading">
      <div class="folds">
      ${fold('set-reading', 'Text of EPUB books', true)}
      <div id="set-sample" aria-hidden="true"><p>The river moved slowly past the old houses. By evening the lamps were lit, and the traveler sat down to read.</p></div>
      <fieldset><legend>Typeface</legend><div class="seg pairs" data-set="font"></div></fieldset>
      <div class="slide">Size <output data-out="size"></output><input data-range="size" type="range" min="12" max="36" step="1"></div>
      <div class="slide">Line height <output data-out="leading"></output><input data-range="leading" type="range" min="1.1" max="2.4" step="0.1"></div>
      <fieldset><legend>Page margins</legend><div class="seg" data-set="edge"><button value="narrow">Narrow</button><button value="normal">Normal</button><button value="wide">Wide</button></div></fieldset>
      </div></details>
      ${fold('set-reading', 'Pages')}
      <fieldset class="viewset"><legend>Pages side by side</legend><div class="seg" data-set="view"><button value="single">One</button><button value="double">Two</button></div></fieldset>
      <fieldset><legend>Page animation</legend><div class="seg" data-set="turn"><button value="turn">Turn</button><button value="slide">Slide</button></div></fieldset>
      <fieldset><legend>Note markers on the page</legend><div class="seg" data-set="margin"><button value="on">Shown</button><button value="off">Hidden</button></div></fieldset>
      </div></details>
      ${fold('set-reading', 'PDFs')}
      <fieldset><legend>Move through the PDF</legend><div class="seg" data-set="scroll"><button value="off">Page by page</button><button value="on">Continuous</button></div></fieldset>
      <fieldset><legend>At 100%, show the</legend><div class="seg" data-set="fit"><button value="page">Whole page</button><button value="width">Full width</button></div></fieldset>
      </div></details>
      ${fold('set-reading', 'Dictionary')}
      <fieldset><legend>Look up button for selected words</legend><div class="seg" id="look-on"><button value="true">Shown</button><button value="false">Hidden</button></div></fieldset>
      <div id="look-row"><label>Dictionary address <input id="look-url" type="url" spellcheck="false" autocapitalize="off" aria-describedby="look-help look-bad"></label>
        <p id="look-bad" role="alert" hidden>The address was not saved. It must start with https:// and have %s where the word goes.</p>
        <p id="look-help">%s is the place of the word. The app sends only the word that you look up. Clear the box to use MyOrdbok again.</p></div>
      </div></details>
      </div>
    </section>
    <section data-page="notes">
      <fieldset><legend>Typeface</legend><div class="seg pairs" data-set="noteface"></div></fieldset>
      <fieldset><legend>Typewriter</legend><div class="seg" data-set="write"><button value="on">On</button><button value="off">Off</button></div></fieldset>
      <p>The typewriter is a full-screen page with only your note. Click the keyboard button in a note to start it. Press Esc to leave it.</p>
      <div id="type-more">
      <fieldset><legend>Sound of the keys</legend><div class="seg" data-set="sound"><button value="mode">In the typewriter</button><button value="all">In all notes</button><button value="off">Off</button></div></fieldset>
      <div class="slide">Volume <output data-out="volume"></output><input data-range="volume" type="range" min="0" max="100" step="5"></div>
      <fieldset><legend>Paper</legend><div class="seg" data-set="paper"><button value="on">Moves as you write</button><button value="off">Stays</button></div></fieldset>
      <fieldset><legend>Strike of each letter</legend><div class="seg" data-set="ink"><button value="on">Shown</button><button value="off">Hidden</button></div></fieldset>
      <fieldset><legend>Other lines</legend><div class="seg" data-set="dim"><button value="on">Dim</button><button value="off">Normal</button></div></fieldset>
      <p>If animations are off, the paper stays, and the strike does not show.</p>
      </div>
    </section>
    <section data-page="goals">
      <div class="folds">
      ${fold('set-goals', 'Reading', true)}
      <div class="slide">Daily goal <output></output><input data-goal="minutes" type="range" min="0" max="120" step="5"></div>
      <fieldset><legend>Reading days</legend><div class="seg" id="goals-days" data-goal="days"></div></fieldset>
      <fieldset><legend>One missed day a week</legend><div class="seg" data-goal="free"><button value="true">Forgive it</button><button value="false">Ends the streak</button></div></fieldset>
      <p>A new goal starts today. Earlier days keep the goal that they had.</p>
      </div></details>
      ${fold('set-goals', 'Sleep, exercise, and food')}
      <div class="slide">Sleep <output></output><input data-goal="sleep" type="range" min="0" max="12" step="0.5"></div>
      <div class="slide">Exercise <output></output><input data-goal="move" type="range" min="0" max="180" step="5"></div>
      <div class="slide">Water <output></output><input data-goal="liters" type="range" min="0" max="5" step="0.25"></div>
      <p>All kettlebell sets also reach the goal for exercise. For food, three meals fill the cell of the day.</p>
      <p>These are general values, not medical advice. Set the goals that are correct for you.</p>
      </div></details>
      ${fold('set-goals', 'Body')}
      <label class="field">Height, cm<input id="set-height" type="number" inputmode="decimal" min="80" max="250" step="0.5" autocomplete="off"></label>
      <p>The app uses it for the body mass index in the Exercise tab, and for the energy of your exercise.</p>
      </div></details>
      ${fold('set-goals', 'Focus timer')}
      <div class="slide">Read for <output></output><input data-goal="focus" type="range" min="5" max="90" step="5"></div>
      <div class="slide">Break <output></output><input data-goal="rest" type="range" min="1" max="30" step="1"></div>
      <label class="check"><input type="checkbox" data-goal="lock"> Lock the screen while reading</label>
      </div></details>
      ${fold('set-goals', 'Reading time')}
      <fieldset><legend>Count my reading time</legend><div class="seg" data-goal="on"><button value="true">On</button><button value="false">Off</button></div></fieldset>
      <p>The app counts time while a book is open and you use it. It stops after three minutes without activity. The time stays with your books, and the app does not send it.</p>
      </div></details>
      </div>
    </section>
    <section data-page="ai" id="chat-set">
      <h3>Connections</h3>
      <ul id="ai-links"></ul>
      <label>Model <select id="ai-model" disabled></select></label>
      <p id="ai-now" role="status"></p>
      <p id="ai-goes"></p>
      <div class="folds">
      ${fold('set-ai', 'Files')}
      <label class="check"><input type="checkbox" id="ai-reads"> Let the AI read the first pages</label>
      <p>The AI always gets the name, size, and date of each file that you sort. With this option, it also gets text from the first pages of PDFs, EPUBs, and text files, up to 1,200 characters. A PDF of scanned pages has no text.</p>
      </div></details>
      ${fold('set-ai', 'Data for online AI')}
      <p>The app asks before it sends these kinds of data to an online AI. These are your answers for “Always allow”. After you remove one, the app asks again.</p>
      <div id="answers"></div>
      </div></details>
      ${fold('set-ai', 'Local AI')}
      <p>The app finds Llama, Ollama, and LM Studio when they run. Write an address only if yours is in a different place.</p>
      <label>AI address <input id="ai-url" type="url" placeholder="Find automatically"></label>
      <label>Bridge address <input id="bridge-url" type="url"></label>
      <p id="bridge-state"></p>
      <button id="ai-connect" type="button" class="solid">Connect</button> <button id="bridge-off" type="button" class="quiet" hidden>Disconnect bridge</button>
      </div></details>
      ${fold('set-ai', 'Claude Code and Codex')}
      <p>If these are on this computer and you signed in, the app can use them without an API key. Your own plan counts the questions. They get no access to your files or apps.</p>
      <div id="agent-list"></div>
      <button id="agent-find" type="button" class="quiet">${u('refresh-cw')}Look again</button>
      </div></details>
      ${fold('set-ai', 'API keys')}
      <p>You can also use your own API key. Anthropic or OpenAI charges your API account for the questions.</p>
      <div id="key-list"></div>
      <label class="check"><input id="key-keep" type="checkbox"> Remember keys in this browser</label>
      <p>The app sends a key only to its own service. An online model gets your question, the sentence, its paragraph, the title, author, and chapter of the book, and the chat. A local model keeps all of this on your computer.</p>
      </div></details>
      ${fold('set-ai', 'Writing style')}
      <p>The style of answers in English. You can use both. The app checks each answer, and asks one time for a simpler answer if necessary.</p>
      <label class="check"><input type="checkbox" data-style="plain"> Plain English</label>
      <label class="check"><input type="checkbox" data-style="ste"> Simplified Technical English</label>
      <p>The second style uses the main rules of ASD-STE100. It does not check the dictionary of the standard. Read the standard at <a href="https://www.asd-ste100.org/" target="_blank" rel="noopener noreferrer">asd-ste100.org</a>.</p>
      </div></details>
      ${fold('set-ai', 'Prompts for books')}
      <p>General goes with each question. Each other prompt is the text of its button. The app always sends the sentence and its paragraph. Clear a box to use the original.</p>
      <div id="prompt-list"></div>
      <button id="prompt-reset" type="button" class="quiet">Restore originals</button>
      </div></details>
      </div>
    </section>
    <section data-page="apps">
      <h3>Obsidian</h3>
      <p id="vault-now"></p>
      <div id="vault-setup"><ol id="vault-steps"></ol><p>After you complete a step, scan the folder again. Keep “New link format” on “Shortest path when possible”, because links with a folder path can break when a note moves.</p><button class="quiet" id="vault-app" hidden>${u('external-link')}Open Obsidian</button></div>
      <label class="field">Different Obsidian vault<input id="vault" placeholder="Your home folder" autocomplete="off" spellcheck="false"></label>
      <p>Write a name only if your notes are in a different vault. Use the name that Obsidian shows.</p>
      <h3>Mac apps</h3>
      <p id="mac-now"></p>
    </section>
    <section data-page="help"><div id="keys"><input id="keys-find" type="search" aria-label="Search the help" placeholder="Search the help" autocomplete="off"><p id="keys-none" role="status" hidden>The help does not have these words.</p><div id="guide-part"><h3>Guide</h3><p>The guide with pictures is in Notes, in the folder <b>Chez Moi guide</b>.</p><div id="guide" class="folds"></div></div><h3 id="keys-title">Keyboard shortcuts</h3><div id="keys-list"></div></div></section>
    <section data-page="about">
      <div id="about-top"><img src="${icon}" alt="" width="64" height="64"><div><span class="mark">Chez <b>Moi</b></span><p id="set-version"></p></div></div>
      <p>Chez Moi keeps your folders, books, and notes in order. It works offline. Your files, notes, and reading time stay in your home folder. There is no account, no advertising, and no tracking.</p>
      <p>Only the AI that you select gets data about your files.</p>
      <h3>Reset</h3>
      <p>Remove all settings, goals, and keys, and all data of the app in this browser. Your files, notes, and history in the home folder stay.</p>
      <button id="reset" type="button" class="quiet">${u('trash-2')}Reset everything</button>
      <h3>Made with</h3>
      <p><a href="https://mozilla.github.io/pdf.js/" target="_blank" rel="noopener noreferrer">PDF.js</a> by Mozilla shows PDFs (Apache License 2.0). The icons are from <a href="https://lucide.dev" target="_blank" rel="noopener noreferrer">Lucide</a> (ISC License). The exercise pictures are from <a href="https://github.com/AlexMollard/Open-Exercise-Art" target="_blank" rel="noopener noreferrer">Open Exercise Art</a> by Alex Mollard (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>).</p>
    </section>
    </div>
  </div>
  <button class="settings-close" aria-label="Close settings" title="Close settings">${u('x')}</button>
</dialog>`);
