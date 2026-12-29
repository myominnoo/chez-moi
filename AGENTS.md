# Copy the shared instructions

The source of the instructions below is `AGENTS.md` in the `shared-ui` repository:

- Local: `~/Documents/GitHub/shared-ui/AGENTS.md`
- Remote: <https://github.com/myominnoo/shared-ui>

Before you start work:

1. Compare the source with the text below the `shared-ui` marker.
2. If they are different, replace all the text below the marker with a copy of the source. Do not change the text above the marker.
3. Compare `.claude/skills/asd-ste100/` in `shared-ui` with the same folder here. If they are different, replace the folder here with a copy of the source.
4. If the copied text points to a different file in `shared-ui`, copy that file to the same path here.

Do not edit the copied text or the copied skill here. Change them in `shared-ui`.

# Commit and push

Always commit and push when a change is complete. Do not ask first.

1. Raise the number in `core/version.js` if the app changed.
2. Run all the tests. If a test fails, correct the cause before you commit.
3. Commit to `main`, and push to `origin`. This also updates the public web app.

# Reference repositories

When the user names one of these repositories, use the local path in the table.

| Name | Local path |
|---|---|
| `quire-reader` | `~/Documents/GitHub/quire-reader` |

<!-- shared-ui: copied text starts below this line -->

# Instructions for agents

## Communication

Always use the ASD-STE100 skill when you write text for a person.

1. Read [.claude/skills/asd-ste100/SKILL.md](.claude/skills/asd-ste100/SKILL.md) before you write your first message.
2. Obey the rules in the skill.
3. Do the final check in the skill before you send the text.

Apply the skill to these types of text:

- Chat replies
- Plans
- Documentation
- Code comments
- Commit messages
- Pull requests
- Error messages

Do not change code, commands, or quoted text. The skill gives the full list of items that you must not change.

If the user asks for a different style, use that style.
