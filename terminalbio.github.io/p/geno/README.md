# geno: current implementation and safety boundaries

Created by Hamza Abdullah (terminalbio).

geno is an in-development pedigree documentation tool. It does not validate ISCN descriptions, calculate risk, diagnose, or provide treatment recommendations. It has not undergone independent clinical or institutional security validation.

## Files

| File | Role |
| --- | --- |
| `site/geno.mjs` | Overview page and workspace markup. The site build writes `p/geno/index.html` from it |
| `geno.js` | State, undo history, panels, map gestures, files |
| `layout.js` | Generations, order across a row, spacing and branch lines |
| `render.js` | The SVG drawing, shared by the workspace and the PDF |
| `conditions.js`, `analysis.js`, `routing.js` | Condition shading, descriptive review, assisted-reproduction line checks |
| `crypto.js`, `pdf.js` | Encrypted backup and PDF report |
| `geno.css` | Workspace styles, on top of the site's `glass.css` |

## Workspace

The overview page explains the tool. "Start a pedigree" opens the workspace, which fills the window. Select a person to edit them, or add their parents, partner, a sibling or a child in one step. Adding a child or sibling also adds any missing parent, as an unrecorded person, so the lines connect. Every change can be undone. Drag the map to pan, pinch or use Ctrl and the wheel to zoom, and drag a person sideways to adjust their position. With the map focused, arrow keys pan and `+`, `-` and `0` zoom and fit. PDF export always uses the whole pedigree.

## Data handling

- Data is held in page memory during a session. The application does not intentionally send patient data to a server. The page loads its code, styles, fonts and pictures only from this website, and its content security policy blocks other sources. The host, browser, device, extensions and network environment remain outside the application's control.
- The encrypted backup uses browser Web Crypto with AES-256-GCM, a fresh random salt and IV, and PBKDF2-HMAC-SHA256 (600,000 iterations). A lost passphrase cannot be recovered. The application also accepts legacy unencrypted JSON backups, which should be protected and retained according to institutional policy.
- PDF reports are **not encrypted**. Save and transfer them only with institution-approved safeguards. PDF text layers are searchable for tested Latin and Greek examples; coverage, extraction fidelity and assistive-technology support for all scripts are not established.
- The static GitHub Pages deployment does not provide user authentication, role-based authorization, centralized storage, audit logs, managed backups, breach response or institutional key management. Encryption alone does not establish compliance with any healthcare privacy law.

## Pedigree representation

Affected, unaffected and unknown states are distinct. The app allows up to five inferred generations and records genetic parents and couple relationships. Siblings and partners share a row, so someone who marries in is drawn beside their partner. Pairings that contradict a parent link, such as an uncle and niece, keep separate rows and are flagged. Adoption brackets, consanguinity double lines, and selected paired twin branches are available. Donor and gestational roles can be selected and displayed as labeled links in eligible layouts, without inferring a couple relationship; these diagrams are not independently validated and some situations are not drawn. Automated layout can cross lines or otherwise mislead. The layout reduces crossings and separates overlapping branch lines, and a warning detects some but not all remaining overlaps. A clinician must verify all relationships, symbols, and labels; the app is not suitable as a standalone clinical record.

Structured fields record parentage context, multiple birth, pregnancy outcome, reported consanguinity and condition details, including cancer site, age and gene or variant. Adoption brackets, a consanguinity double line, and twin branches for pairs with matching group IDs and genetic parents are displayed. Dotted adoptive-parent lines and gestational links are drawn only in eligible inferred-generation layouts; otherwise the review flags missing links. Ongoing pregnancy and selected pregnancy outcomes have distinct symbols. Other complex contexts remain annotations. Horizontal offsets provide limited manual layout adjustment. The local review summarizes entries and flags selected missing or duplicate information; it does not classify inheritance or calculate risk. Counts by inferred generation depend on the entered genetic parent links and can be misleading if the pedigree is incomplete.

Up to three additional conditions can be recorded with affected or reported-carrier status. Each named condition has one shade across the family, listed in the key and written under each symbol. Symbols are divided into ordered sections; hatching marks a reported carrier. Shades repeat after six conditions, which is flagged. This is a limited representation, not a validated interpretation of carrier status or a full multi-condition system. Free-text conditions are not shaded. Review all symbol meanings and the legend before use.

Cite geno: H. Abdullah, geno: Pedigree documentation workspace. (Nov. 01, 2026). Zenodo. doi: 10.5281/zenodo.23851996. The page shows `doi.svg`; the report draws the same badge in `pdf.js`. Change both, and `CITATION.cff`, if the DOI changes.

Pedigree nomenclature reference: Bennett RL, Steinhaus French K, Resta RG, Austin J. Standardized pedigree nomenclature update centered on sex and gender inclusivity: NSGC practice resource. J Genet Couns. 2022;31:1238–1248. doi:10.1002/jgc4.1621; correction doi:10.1002/jgc4.2020.

See [SYMBOL-ACCEPTANCE.md](SYMBOL-ACCEPTANCE.md) for the current symbol-by-symbol engineering checklist and outstanding cases.

## Evidence still required

Independent genetic-counselor review of representative and difficult cases, accessibility and cross-browser testing, clinically reviewed symbol and layout acceptance criteria, security assessment, institutional approvals, regulatory analysis by jurisdiction, and formal versioned releases remain outstanding. No professional society or institution has approved or endorsed this software.

## Verification performed

`node --test scripts/geno-*.test.*` covers encryption, descriptive review, conditions, line routing and family layout.

`node --test scripts/geno-crypto.test.mjs` checks encryption/decryption, wrong passwords, tampering, and short passphrases. Local browser checks have exercised encrypted backup save/open and a sample PDF. These tests are limited and do not constitute clinical validation or penetration testing.
