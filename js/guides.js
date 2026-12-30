// The text for the AI tools that work directly in the home folder. Claude Code reads CLAUDE.md, and Codex reads AGENTS.md.
import { FILE } from './standard.js';
export const GUIDES = ['CLAUDE.md', 'AGENTS.md'];
export const guideText = () => `# Files in this folder

Read \`${FILE}\` before you move, rename, or save a file here. It has the subjects, the folders below each subject, the rules for sorting, and the rules for file names.

1. Read the start of each file, and find the facts: the organization, the subject or item, the event, the type of document, and the date.
2. Put related files in one folder. An invoice from a dentist goes with the dentist, not with other invoices.
3. If the tool \`place_files\` of Chez Moi is available, give it the facts. It gives the correct path.
4. If it is not available, use the lines of the subject in \`${FILE}\`. Go to the last level that the facts support, and use a folder that is there before you make a new one.
5. Never leave a file at a general level, for example directly in \`22 Money\`. If a fact is missing, or if two folders fit equally, ask.
6. Show the plan before you move the files. Do not delete files, and do not replace files.
7. Do not change the folder \`.chez-moi\`, the notes in \`04 Notes\`, or the books in \`30 Library\`. The Journal has the data of the app.
`;
// The text before version 0.40.0. If the person did not change it, the app writes the new one.
export const oldGuide = () => guideText().replace(/^7\. .*$/m, '7. Do not change the folder `.chez-moi`, or the books, the notes, and the Journal in `30 Library`.');
