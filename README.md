# terminalbio website

Static site for terminalbio.com: a quiet, bright interface in iOS-style glass, with ray-traced glass sculptures of biology at four scales.

## Run it

    npm ci
    npm start        # builds dist/ and serves it

- `npm run build` writes the site to `dist/`
- `npm run check` builds, then checks every link, asset, anchor, id and script, and the 30 XIRA3 studies
- `npm test` checks blog publishing, geno and the console

Pushing to `main` deploys `dist/` through `.github/workflows/deploy-pages.yml`. `CNAME` keeps terminalbio.com.

## Where things are

| Path | What it holds |
| --- | --- |
| `site/pages.mjs` | All page copy |
| `site/kuiper.mjs` | Kuiper Health: all ten pages, the ecosystem map and the core-loop sketch |
| `site/studies.json` | The 30 XIRA3 studies, each with a type, a field and, where work has begun, a state |
| `site/layout.mjs` | Header, tab bar, footer, icons and reusable blocks |
| `site/assets/glass.css` | The whole design system, in one file |
| `site/assets/h-*.webp`, `m-*.webp`, `h-molecule.mp4` | Glass renders and the hero loop |
| `tools/` | The renderer that made them, with the exact settings |
| `site/assets/ui.js` | Tabs, search, study finder, sharing sketch, contact form |
| `site/assets/lock.js` | Blocks the right-click menu and developer-tools shortcuts on every page |
| `site/assets/share/`, `tools/share.py` | Link-preview pictures, one per page, and the script that makes them |
| `content/posts/` | Blog articles, edited through Pages CMS (guide at `/admin/`) |
| `p/geno/`, `site/geno.mjs` | geno, the pedigree workspace: its code, and its page |
| `site/console/`, `scripts/console.mjs` | The ARCARUPA Nusantara console, built to `/arcarupa/console/`. To update it, replace `index.html`; `console.css` carries the site's design. Fill all four values in `study.json` to remove the training-only notice. `vision/` holds the face detection library and model, served from this site |

In page HTML, `"@path/"` is an internal link and `"~file"` is an asset. The build turns both into relative URLs.

## Behaviour worth knowing

- The site is light in both system themes, by design. Reduced motion, reduced transparency and increased contrast are respected.
- Floating bars bend what passes under their rim in Chromium browsers. Safari and Firefox show frosted glass.
- Pages are readable without JavaScript. Old `.html` addresses and `/keplerhealth/` redirect.
- The contact form opens a draft in the visitor's email app or Gmail, or copies it. Nothing is sent from the page.
- The home animation loads on large screens only, has a pause button, and stays still for reduced motion or data saving.
- `lock.js` is a deterrent, not protection: browsers always receive page code, and this repository is public. Keep secrets out of both.
- A new page or article without its own picture in `share/` uses the home or blog picture. Run `python3 tools/share.py` after a build to make one.
- **Blog drafts are not private.** They stay off the site but are visible in this public repository and its history.
- The site makes no performance, client or availability claims beyond what is stated in the original copy.

Google Sans Flex is self-hosted under the SIL Open Font License (`site/assets/google-sans-flex-LICENSE.txt`).
