# JEAPH typesetting guide

For the typesetter of the *Journal of Evidence and Action in Public Health* (JEAPH). You receive the copyedited, accepted files from the editorial office (email **T1**, with a view-only Google Drive folder).

## What is automatic

Each article is one text file, `jeaph/articles/<article id>.qmd`, in this repository. From it the journal templates make, with no design work by you:

- the **web page** (journal header, title, authors and affiliations, dates, abstract, keywords, contents list, figures, tables, CC BY 4.0 licence);
- the **PDF** in the journal's print layout (fonts, margins, running header, article number such as e001);
- **"Cite this article"** and BibTeX, and the Google Scholar tags;
- the **reference list in Vancouver style** (NLM *Citing Medicine*), numbered in order of citation.

Do not change fonts, colours or layout in an article. If something looks wrong for every article, tell the office.

## Your work, step by step

1. **Install** [Quarto](https://quarto.org) (free) and get a copy of this repository (`git clone`, or *Fork* on GitHub).
2. **Create the article file from the template.** Copy [`jeaph/_templates/jeaph-2027-0001.qmd`](jeaph/_templates/jeaph-2027-0001.qmd) and [`jeaph-2027-0001.bib`](jeaph/_templates/jeaph-2027-0001.bib) into `jeaph/articles/`, renamed to the article id in lower case (e.g. `jeaph-2027-0004.qmd` and `.bib`), and change the id inside the file too. Every value to replace is in [square brackets], and every field has a note above it:
   - **title, shorttitle** (running header), **author** (name, affiliation, ORCID, email, `corresponding: true` for the corresponding author);
   - **date** (publication date), **categories** (article type), **abstract** (structured), **keywords** (MeSH);
   - **bibliography** (the .bib file name), **citation → page** (article number e001, from the office), **doi** (the Zenodo DOI `10.5281/zenodo.…` that the office reserved at acceptance and sends with T1; put it under `citation:` as `doi: "10.5281/zenodo.1234567"`);
   - the **jeaph:** block (thread and stage from the office; the six one-line summaries from the abstract; MeSH; key references with DOIs) – it feeds the journal's evidence-to-action map.
3. **Body text.** Convert the Word file: `quarto pandoc final.docx -t markdown -o body.md`, then paste it below the top part. Use `##` for main headings and `###` for sub-headings. Keep the two `{{< include … >}}` lines that the article file already has.
4. **Tables:** Markdown tables with a caption line under the table: `: Caption text {#tbl-1}`. Write the caption **without** "Table 1"; the number is added automatically. Refer to it in the text as `@tbl-1`. Large tables can stay as images only if the office agrees.
5. **Figures:** put them in `jeaph/articles/figures/<article id>/` (PNG or JPG, at least 300 dpi for print) and write `![Caption text.](figures/<article id>/fig1.png){#fig-1}`, again without "Figure 1" in the caption. Refer to it as `@fig-1`.
6. **References (Vancouver):**
   - Put the references in `jeaph/articles/<article id>.bib` (BibTeX). Most can be made from DOIs: [doi2bib.org](https://www.doi2bib.org), Zotero or Mendeley export. The sample file shows a journal article, a book, a WHO report and a government document. Check authors, year, volume, pages and DOI against the source.
   - The .bib file must not contain comment lines starting with `%` (the PDF step cannot read them).
   - Only references cited in the text appear in the list. The list is titled "References" and placed at the end automatically; do not add a References heading.
   - Cite in the text as `[@key]`, several as `[@key1; @key2]`. The numbers and the list are made automatically, in order of first citation.
   - Do not type reference numbers or the reference list by hand.
7. **Preview:** in the `jeaph` folder run `quarto render articles/<article id>.qmd`. Open `jeaph/_site/articles/<article id>.html` and `.pdf`. Check every heading, table, figure, symbol, equation and reference.
8. **Proof to the author:** send the **PDF** (and, if useful, the HTML file) to the author named in T1, **copying the journal office** (the address in T1) on every email. Ask for approval or a numbered list of corrections within 3 working days.

## Corrections: who decides

| Kind of change | Who decides |
|---|---|
| Typing errors, formatting, reference style, figure quality, author's spelling of their own name or affiliation | You, with the author (office copied) |
| Anything that changes **content**: results, numbers, conclusions, adding or removing text, tables or figures, adding or removing authors | **The handling editor.** Send the request to the office and wait for the approval before changing anything |

## Email templates for the typesetter

Copy, fill the brackets, and always copy the journal office (the address in T1).

**1. Proof to the author**
> Subject: [ID]: proof of your article for checking
>
> Dear [author], please find attached the proof of your article [ID], "[title]", to be published in JEAPH. Please check it carefully, especially author names, affiliations, numbers, tables and references, and reply within 3 working days with either "approved" or a numbered list of corrections (page, line, current text → corrected text). Only errors can be corrected at this stage; changes to content need the editor's approval. With regards, [your name], Typesetting, JEAPH

**2. Content change: to the office for the editor's approval**
> Subject: [ID]: change requested at proof stage – editor's approval needed
>
> Dear Editorial Office, for [ID] the author has asked for the following change, which affects content: [what, where, and the author's reason]. I have not made this change. Please let me know the editor's decision. With regards, [your name]

**3. Corrected proof to the author**
> Subject: [ID]: corrected proof
>
> Dear [author], the corrected proof of [ID] is attached, with the corrections you listed [and the change approved by the editor]. Please confirm "approved" or send any remaining errors within 2 working days. With regards, [your name]

**4. Author approved: to the office**
> Subject: [ID]: proof approved by the author – ready to publish
>
> Dear Editorial Office, the author approved the final proof of [ID] on [date] (email below). The final files are [attached / in pull request link]. With regards, [your name]

The office answers content-change requests with email **T3** (approved or not approved), after asking the handling editor with **T2**.

## When the author approves

Tell the office and send the final `.qmd`, `.bib` and figures (or open a *pull request* on GitHub). **Do not publish or merge** anything yourself: the office merges the article, and once the journal is rebuilt runs **Actions → "JEAPH: Zenodo DOI" → publish** with the article id. That uploads the PDF to Zenodo and the DOI starts working.

Manuscripts are confidential until they are published. Do not share them or keep copies after the work is done.
