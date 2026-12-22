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
2. **Create the article file.** Either ask the office to run *Actions → "JEAPH: add an accepted article"*, or copy an existing article file and change its top part (the YAML between the `---` lines): `title`, `author` (name, affiliation, ORCID), `date`, `categories` (article type and step), `abstract`, `keywords`, `citation: page:` (e.g. e001) and the `jeaph:` fields the office gives you.
3. **Body text.** Convert the Word file: `quarto pandoc final.docx -t markdown -o body.md`, then paste it below the top part. Use `##` for main headings and `###` for sub-headings. Keep the two `{{< include … >}}` lines that the article file already has.
4. **Tables:** Markdown tables, with a caption line `: Table 1. …` under the table. Large tables can stay as images only if the office agrees.
5. **Figures:** put them in `jeaph/articles/figures/<article id>/` (PNG or JPG, at least 300 dpi for print) and write `![Figure 1. Caption.](figures/<article id>/fig1.png)`.
6. **References (Vancouver):**
   - Put the references in `jeaph/articles/<article id>.bib` (BibTeX). Most can be made from DOIs: [doi2bib.org](https://www.doi2bib.org), Zotero or Mendeley export. Check authors, year, volume, pages and DOI against the source.
   - Add `bibliography: <article id>.bib` to the top part.
   - Cite in the text as `[@key]`, several as `[@key1; @key2]`. The numbers and the list are made automatically, in order of first citation.
   - Do not type reference numbers or the reference list by hand.
7. **Preview:** in the `jeaph` folder run `quarto render articles/<article id>.qmd`. Open `jeaph/_site/articles/<article id>.html` and `.pdf`. Check every heading, table, figure, symbol, equation and reference.
8. **Proof to the author:** send the **PDF** (and, if useful, the HTML file) to the author named in T1, **copying the journal office** (the address in T1) on every email. Ask for approval or a numbered list of corrections within 3 working days.

## Corrections: who decides

| Kind of change | Who decides |
|---|---|
| Typing errors, formatting, reference style, figure quality, author's spelling of their own name or affiliation | You, with the author (office copied) |
| Anything that changes **content**: results, numbers, conclusions, adding or removing text, tables or figures, adding or removing authors | **The handling editor.** Send the request to the office and wait for the approval before changing anything |

## When the author approves

Tell the office and send the final `.qmd`, `.bib` and figures (or open a *pull request* on GitHub). **Do not publish or merge** anything yourself: the office publishes, registers the DOI (Zenodo) and adds it to the article.

Manuscripts are confidential until they are published. Do not share them or keep copies after the work is done.
