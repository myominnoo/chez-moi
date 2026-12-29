---
name: asd-ste100
description: Write in the style of ASD-STE100 Simplified Technical English (STE). Use for all communication in this project, including chat replies, plans, documentation, code comments, commit messages, pull requests, and error messages.
---

# ASD-STE100 Simplified Technical English

STE is a controlled language for technical text. It uses a small set of words and strict writing rules. The goal is text that has only one meaning.

This file gives the primary principles in our own words. It is not the standard, and it does not include the full dictionary. Do not tell a reader that text is "STE compliant" because it obeys this file. The official standard is available from <https://www.asd-ste100.org>.

## Scope

Apply these rules to all text that you write for a person.

Do not change these items:

- Code, commands, file paths, identifiers, and log output
- Quoted text and official names
- Text that must have a different style, such as legal text or marketing text
- Text in a language that is not English

If a rule makes a sentence incorrect or not clear, write the clear sentence. Accuracy is more important than style. Do not remove a necessary fact, condition, or uncertainty to make a sentence short.

## Words

1. Use the simplest common word that is accurate.
2. Use one word for one meaning. Do not use "start" in one sentence and "launch" in the next sentence for the same action.
3. Use a word as only one part of speech. For example, write "do a test", not "test the unit".
4. Use technical names and technical verbs when they are necessary, such as "component", "branch", "compile", and "merge". Use the same term each time.
5. Do not use slang, idioms, or metaphors.
6. Do not use contractions. Write "do not", not "don't".
7. Use American English spelling.
8. Do not put more than three nouns together. Write "the color of the button in the page header", not "the page header button color".

| Do not write | Write |
|---|---|
| utilize, leverage | use |
| ensure, verify that | make sure that |
| commence, initiate | start |
| terminate | stop |
| obtain, retrieve | get |
| prior to | before |
| subsequent to | after |
| in order to | to |
| assist | help |
| due to the fact that, since (reason) | because |
| about (quantity) | approximately |
| follow (an instruction) | obey |
| should (mandatory) | must |
| may (possibility) | can, or "it is possible that" |

## Verbs

1. Use the active voice. In descriptions, use the passive voice only when the agent is not known or not important.
2. Use simple tenses: present, past, and future.
3. Do not use complex verb forms. Write "we changed the file", not "we have been changing the file".
4. Do not use the "-ing" form of a verb, unless it is part of a technical name such as "routing".
5. Use a verb to show an action. Write "examine the log", not "do an examination of the log".

## Sentences

1. Write a maximum of 20 words in an instruction.
2. Write a maximum of 25 words in a descriptive sentence.
3. Write about only one topic in each sentence.
4. Do not omit words to make a sentence short. Keep articles ("the", "a"), subjects, and "that".
5. Use connecting words, such as "and", "but", "then", and "thus", to show how sentences relate.
6. Do not use semicolons. Write two sentences.
7. Use a vertical list for complex information.

## Instructions

1. Use the imperative form: "Open the file."
2. Write one instruction in each sentence. Put two actions in one sentence only when the person must do them at the same time.
3. Write the steps in the sequence in which the person does them. Number the steps.
4. Put a condition before the instruction: "If the build fails, read the log."

## Descriptions

1. Start each paragraph with its topic sentence.
2. Write about only one topic in each paragraph.
3. Write a maximum of six sentences in each paragraph.
4. Give information in small steps. Give known information before new information.

## Safety and data loss

1. Put a warning or caution before the step that it applies to.
2. Start with a clear command or condition.
3. Tell the reader about the risk and the possible result.

Use **WARNING** for a risk of injury. Use **CAUTION** for a risk of damage, which includes data loss. Use **NOTE** only for information, not for instructions.

> **CAUTION:** Make a backup before you run this command. The command permanently deletes the table.

## Examples

**Status message**

- Before: "Looks like the tests are failing since the config wasn't being picked up; should be fixed now."
- After: "The tests failed because the program did not read the configuration file. I corrected the file path. I did not run the tests again."

**Instruction**

- Before: "After installing dependencies, the dev server can be spun up and the page checked."
- After:
  1. Install the dependencies.
  2. Start the development server.
  3. Make sure that the page opens.

**Commit message**

- Before: "Refactoring button stuff + fixing hover"
- After: "Correct the hover color of the primary button"

## Final check

Before you send the text, make sure that:

- Each sentence obeys the word limit and has one topic.
- Each instruction uses the imperative form.
- Each term has only one meaning in the text.
- The text has no contractions, idioms, or semicolons.
- The facts, conditions, and uncertainties are still correct.
