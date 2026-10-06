# Paper bodies

Add an English Markdown file named after a paper, for example `stglight.md`, and set the corresponding publication's `bodyMarkdownPath` to `src/papers/stglight.md` in `src/content.json` or the local admin. Save the file and the reference before using the project-page preview.

Start section headings at `##`; the page already supplies its title and author list. Use `/content/...` image paths pointing to `public/content/`. Inline formulas use `$...$` or `\(...\)`; display formulas use `$$...$$` or `\[...\]`. Code preserves formula syntax literally. Escape literal dollar signs with `\$`.

Tables support the same inline formulas as paragraphs. When a formula touches letters or digits, use parentheses rather than dollar delimiters: `RMSE\(\downarrow\)` and `SH\(_{rank=55}\)`. Dollar delimiters touching words may remain literal text. Tables and their numbered captions use the same 14.5px text size and 1.6 line height as figure captions; formulas scale with the table text.

Second- and third-level headings appear in the bottom-right Contents control, including supplementary sections. The native expandable directory and its section links also work without JavaScript. Headings receive stable, unique anchors. For a numbered figure, put an image in its own paragraph, followed by a caption paragraph beginning with `**Figure 1.**` (or `**Figure S1.**` for supplementary material). The renderer creates a figure with a text caption. Images are displayed inline without a click-to-open or zoom interaction. WebP dimensions are read on the server, and transparent diagrams have a white display surface in both themes.

Paragraphs and full-width figures use the page's 900px content area. To retain an original half-column figure, add the image title `"layout:half"`. Use `"layout:aside"` to pair a half-column figure with the text paragraph immediately before it:

```markdown
The paragraph explaining the figure goes here.

![Description of the figure](/content/papers/example/diagram.webp "layout:aside")

**Figure 1.** The figure's caption.
```

Unmarked figures use the full content width. Independent half-column figures are centered with a maximum width of 450px. Aside pairs place text on the left and the figure on the right with a 32px gap at viewport widths of at least 1024px; smaller screens stack them in that reading order. Half-column figures use the container's full width at 720px and below. Layout titles are internal metadata and do not appear as image tooltips. Aside figures must follow a top-level text paragraph, without an intervening heading, table, display equation, or other figure.

Keep supplementary material below `## Supplementary Material`, with its sections at `###` and separate `S` prefixes for figure, table, equation, and reference numbers. Equation numbers use explicit KaTeX `\tag{...}` commands. The three checked-in paper bodies are transcriptions of the supplied manuscripts; edit them directly without requiring the ignored PDF, TeX, or BibTeX source files at build time.

Numbered figure, table, and equation mentions become section links automatically, including `Fig. 3`, `Table S2`, `Tab. 1`, and `Eqs. (3)–(5)`. Numbered tables begin with a caption paragraph such as `**Table 1.**`; multiple panels share that caption's anchor. Display equations use explicit `\tag{1}` or `\tag{S1}` numbers. Their anchors are `figure-3`, `table-s2`, and `equation-1`, respectively. Duplicate numbered targets and missing explicit figure/table/equation targets fail validation. Code, mathematics, image alt text, existing links, headings, and a figure or table's own caption label are left alone.

Under `## References` or `### Supplementary References`, write each complete bibliography entry as a paragraph beginning with `[1]` or `[S1]`. These entries use smaller sans-serif text; their titles, venue formatting, and DOI links remain intact. Textual citations such as `[1, 2, 3]`, `[1–3]`, and `[S1]` open one panel containing the full entries in that order. A group becomes interactive only when all its numbers correspond to bibliography entries. Brackets in math or code remain literal, and the bibliography itself is never converted into citation buttons.

Citation panels copy the pre-rendered bibliography without fetching data. Activate a citation with a click, Enter, or Space; close it with the same citation, the close button, Escape, or an outside click. Scrolling the page or resizing the window also dismisses it; scrolling within the panel does not. Without JavaScript, citation numbers remain non-interactive text and the full bibliography remains readable. Figure, table, and equation links continue to work.

`npm run content:check` validates body paths, headings, local images, and KaTeX formulas. Saving a Markdown file also refreshes the development page. Clearing the reference or leaving the file empty keeps the existing introduction.
