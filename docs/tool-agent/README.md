# FOG Tool Builder: a Copilot agent that makes interactive tools

Editors upload an Excel workbook (or describe what they need), and the agent writes one `.html` file in the FOG style that drops straight into the FOG OneDrive folder. How tools are shown in the guide: [EDITOR-GUIDE.md](../EDITOR-GUIDE.md#interactive-tools) and the README.

## Files

| File | Use |
|---|---|
| `instructions.txt` | Paste into the agent's **Instructions** (under the 8,000 character limit) |
| `FOG-tool-spec.txt` | Upload as **Knowledge**: the full rules (colours, layout, messages, checklist) |
| `fog-tool-template.html` | Upload as **Knowledge**: the starting point for every tool. Only its `TOOL SETTINGS` block is changed |
| *Sandbag Planning Calculator.html* | Upload as **Knowledge**: a finished example (kept with the FOG content, not in this repo) |

If the agent will not accept `.html` files as knowledge, rename them to `.txt` and upload them again.

## Create the agent (Microsoft 365 Copilot)

1. Open Microsoft 365 Copilot (copilot.cloud.microsoft, or Copilot in Teams/Edge) → **Agents** → **Create agent** → **Configure**.
2. **Name:** `FOG Tool Builder`
3. **Description:** `Turns an Excel calculator or a plain description into an interactive tool (one HTML file) in the SASES Field Operations Guide style, ready to add to the FOG OneDrive folder.`
4. **Instructions:** paste all of `instructions.txt`.
5. **Knowledge:** upload `FOG-tool-spec.txt`, `fog-tool-template.html` and `Sandbag Planning Calculator.html`. Turn off searching the web, so the agent only uses these.
6. **Capabilities:** turn on **Code interpreter** (shown as *Create documents, charts, and code* with a Copilot licence). The agent needs it to read the formulas in a workbook, to test the numbers and to hand back a downloadable `.html` file.
7. **Starter prompts:**
   - *Turn my Excel calculator into a FOG tool* — "I'll upload a workbook. Turn it into a FOG tool."
   - *Describe a new tool* — "I need a tool that works out …"
   - *Change a tool* — "Here is a tool from the guide. Please change …"
   - *Check a tool's numbers* — "Test this tool against this workbook."
8. **Create**, try it (below), then **Share** with the FOG editors only. Sharing and code interpreter may depend on the organisation's Copilot licence and settings; ask SES IT if an option is missing.

## How editors use it

1. Open the agent, upload the workbook (or describe the tool).
2. Read the plan it shows (inputs, constants, formulas, results) and correct it. Nothing is built until you say OK.
3. Check the test table it shows: the workbook and the tool must give the same answers.
4. Download `<Tool name>.html`, open it in Edge or on a phone and try it.
5. Ask a second person to check the numbers.
6. Put the file in the right FOG OneDrive folder. It appears in the guide within about 15 minutes.

## Try the agent

- Upload the original sandbag workbook. The plan should list length, courses, allowance, time allowed, materials time and people; the constants 2 bags/m/course, 0.021 m³/bag, 20 and 12 bags/person/hour; and the test table should match the workbook.
- Ask for a change ("add a 2-person team size option") and check that only that changed and the complete file came back.
- Ask it to use a rate you did not give it. It should ask instead of guessing.

## Why a template

Copilot writes long files unreliably (it can stop part-way or drift from the style). The template already handles the FOG look, dark mode, text size, frame height and accessibility, so the agent only writes the inputs, the formulas and the result text (about 60 lines). Tools stay consistent and small, and a broken calculation shows a warning instead of a broken page.
