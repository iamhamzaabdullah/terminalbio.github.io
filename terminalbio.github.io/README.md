# terminalbio website

Static site for terminalbio.com: a quiet, bright interface in iOS-style glass, with ray-traced glass sculptures of biology at four scales.

## Run it

    npm ci
    npm start        # builds dist/ and serves it

- `npm run build` writes the site to `dist/`
- `npm run check` builds, then checks every link, asset, anchor and id, and the 30 XIRA3 studies
- `npm test` checks blog publishing

Pushing to `main` deploys `dist/` through `.github/workflows/deploy-pages.yml`. `CNAME` keeps terminalbio.com.

## Where things are

| Path | What it holds |
| --- | --- |
| `site/pages.mjs` | All page copy |
| `site/studies.json` | The 30 XIRA3 studies, each with a type, a field and, where work has begun, a state |
| `site/layout.mjs` | Header, tab bar, footer, icons and reusable blocks |
| `site/assets/glass.css` | The whole design system, in one file |
| `site/assets/h-*.webp`, `m-*.webp`, `h-molecule.mp4` | Glass renders and the hero loop |
| `tools/` | The renderer that made them, with the exact settings |
| `site/assets/ui.js` | Tabs, search, study finder, sharing sketch, contact form |
| `content/posts/` | Blog articles, edited through Pages CMS (guide at `/admin/`) |
| `p/geno/`, `site/geno.mjs` | geno, the pedigree workspace: its code, and its page |
| `site/console/`, `scripts/console.mjs` | The ARCARUPA Nusantara console, built to `/arcarupa/console/`. To update it, replace `index.html`; `console.css` carries the site's design. Fill all four values in `study.json` to remove the training-only notice |

In page HTML, `"@path/"` is an internal link and `"~file"` is an asset. The build turns both into relative URLs.

## Behaviour worth knowing

- The site is light in both system themes, by design. Reduced motion, reduced transparency and increased contrast are respected.
- Floating bars bend what passes under their rim in Chromium browsers. Safari and Firefox show frosted glass.
- Pages are readable without JavaScript. Old `.html` addresses and `/keplerhealth/` redirect.
- The contact form opens an email draft. Nothing is sent from the page.
- **Blog drafts are not private.** They stay off the site but are visible in this public repository and its history.
- The site makes no performance, client or availability claims beyond what is stated in the original copy.

Google Sans Flex is self-hosted under the SIL Open Font License (`site/assets/google-sans-flex-LICENSE.txt`).
