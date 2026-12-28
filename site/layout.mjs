// Page shell, icons and small building blocks.
import { existsSync } from 'node:fs';
// In page HTML, "@path/" is an internal link and "~file" is an asset. The build resolves both.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slug = p => p.replace(/\/$/, '').replace(/\//g, '-') || 'home';

const ICONS = {
  home: '<path d="M4 11 12 4l8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 20.5V14h5v6.5"/>',
  chip: '<rect x="6.5" y="6.5" width="11" height="11" rx="3"/><path d="M10 3.5v3m4-3v3m-4 11v3m4-3v3M3.5 10h3m-3 4h3m11-4h3m-3 4h3"/>',
  person: '<circle cx="12" cy="7.5" r="3.7"/><path d="M4.8 20.5c.5-4.2 3.3-6.5 7.2-6.5s6.7 2.3 7.2 6.5"/>',
  flask: '<path d="M9.5 3.5h5m-4 0V10l-5.2 8.2a1.6 1.6 0 0 0 1.4 2.5h10.6a1.6 1.6 0 0 0 1.4-2.5L13.5 10V3.5M8 15h8"/>',
  menu: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.500" cy="12" r="1.2"/>',
  search: '<circle cx="10.800" cy="10.800" r="6.300"/><path d="m15.600 15.600 4.900 4.900"/>',
  close: '<path d="m6.500 6.500 11 11m0-11-11 11"/>',
  chev: '<path d="m9 5.500 6.500 6.500L9 18.500"/>',
  out: '<path d="M8 6.500h9.500V16M17 7 6.500 17.500"/>',
  loop: '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4h-4"/>',
  drag: '<path d="M12 3.500v17m-8.500-8.500h17M9.500 6 12 3.500 14.500 6m-5 12 2.500 2.500 2.500-2.500M6 9.500 3.500 12 6 14.500m12-5 2.500 2.500-2.500 2.500"/>',
  pen: '<path d="M4.500 19.500h4L19 9a2.500 2.500 0 0 0-3.800-3.800L4.500 15.500z"/>',
  mail: '<rect x="3.500" y="5.500" width="17" height="13" rx="3"/><path d="m4.500 8 7.500 5.500L19.500 8"/>',
  layers: '<path d="m12 4 8.500 4.500L12 13 3.500 8.500z"/><path d="m3.500 12.500 8.500 4.500 8.500-4.500m-17 4L12 21l8.500-4.500" /> ',
  grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="2"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="2"/>',
  face: '<path d="M6 10.500a6 6 0 0 1 12 0c0 5.500-2.800 10-6 10s-6-4.500-6-10z"/><path d="M9 11.500h1.500m3 0H15M10.500 16h3"/>',
  tree: '<rect x="4" y="4" width="6" height="6" rx="1"/><circle cx="17" cy="7" r="3"/><path d="M10 7h4m-2 0v7"/><circle cx="12" cy="17" r="3"/>',
  lock: '<rect x="5.500" y="10.500" width="13" height="9.500" rx="3"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>',
  pause: '<path d="M9 6.500v11m6-11v11"/>', play: '<path d="M8.500 6v12l9-6z"/>',
  time: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  wave: '<path d="M6 9.500a4 4 0 0 1 0 5m3.500-7.500a8 8 0 0 1 0 10M13 4.500a12 12 0 0 1 0 15"/>',
};
export const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const MARK = '<svg viewBox="6 8 76 62" aria-hidden="true"><g><path d="M7 12h18v17h17v18H25v21H7V47h18V29H7z"/><path fill-rule="evenodd" d="M39 9h17v26h8a17 17 0 0 1 0 34H39V9Zm17 42v1h8a4 4 0 0 0 0-8h-8v7Z"/></g></svg>';
export const logo = `<a class="logo" href="@" aria-label="terminalbio home">${MARK}terminalbio</a>`;

export const NAV = [['biocompute/', 'Biocompute'], ['kuiperhealth/', 'Kuiper Health'], ['applications/', 'Applications'], ['research/', 'Research'], ['blog/', 'Blog'], ['about/', 'About']];
const TABS = [['', 'Home', 'home'], ['biocompute/', 'Compute', 'chip'], ['research/', 'Research', 'flask'], ['kuiperhealth/', 'Kuiper', 'person']];
const MENU = [['', 'Home', 'home'], ['biocompute/', 'Biocompute', 'chip'], ['platform/', 'Platform', 'layers'], ['models/', 'Models', 'grid'], ['applications/', 'Applications', 'drag'], ['p/geno/', 'geno', 'tree'], ['kuiperhealth/', 'Kuiper Health', 'person'], ['research/', 'Research', 'flask'], ['arcarupa/', 'ARCARUPA', 'face'], ['xira40/', 'XIRA 2040', 'time'], ['xira3/', 'XIRA3', 'layers'], ['blog/', 'Blog', 'pen'], ['about/', 'About', 'person'], ['contact/', 'Contact', 'mail'], ['privacy/', 'Privacy', 'lock']];

// Which nav item a page belongs to
const area = p => p.startsWith('p/geno') ? 'applications/' : p.startsWith('kuiperhealth/') ? 'kuiperhealth/' : p.startsWith('blog/') ? 'blog/' : ['xira3/', 'xira40/', 'arcarupa/'].includes(p) ? 'research/' : ['platform/', 'models/'].includes(p) ? 'biocompute/' : p;
const links = (list, at, icon) => list.map(([p, t, i]) => `<a href="@${p}"${p === at ? ' aria-current="page"' : ''}>${icon ? ic(i) : ''}${icon ? `<span>${t}</span>` : t}</a>`).join('');

export const shell = at => ({
  before: `<a class="skip" href="#main">Skip to content</a>
<header class="top bar" data-liquid>${logo}<nav class="topnav" aria-label="Main">${links(NAV, at)}</nav><div class="topend"><button class="round" type="button" data-open="search" aria-label="Search the site">${ic('search')}</button><a class="btn main" href="@contact/">Contact</a></div></header>`,
  after: `<footer><div>${logo}<p>Intelligence for living systems.</p><p>© 2026 terminalbio</p></div>
<div><b>Build</b><ul><li><a href="@biocompute/">Biocompute</a></li><li><a href="@platform/">Platform</a></li><li><a href="@models/">Models</a></li><li><a href="@applications/">Applications</a></li><li><a href="@p/geno/">geno</a></li></ul></div>
<div><b>Research</b><ul><li><a href="@research/">Research</a></li><li><a href="@arcarupa/">ARCARUPA</a></li><li><a href="@xira40/">XIRA 2040</a></li><li><a href="@xira3/">XIRA3</a></li><li><a href="@blog/">Blog</a></li></ul></div>
<div><b>Company</b><ul><li><a href="@kuiperhealth/">Kuiper Health</a></li><li><a href="@about/">About</a></li><li><a href="@contact/">Contact</a></li><li><a href="@privacy/">Privacy</a></li><li><a href="https://github.com/iamhamzaabdullah" rel="noopener">GitHub</a></li></ul></div></footer>
<nav class="tabbar bar" data-liquid aria-label="Tabs">${links(TABS, at, true)}<button type="button" data-open="menu">${ic('menu')}<span>More</span></button></nav>
<dialog class="sheet bar" id="menu" aria-labelledby="menu-t"><div class="sheet-top"><h2 id="menu-t">Go to</h2><button class="close" data-close type="button" aria-label="Close menu">${ic('close')}</button></div><div class="scroller"><nav aria-label="All pages">${MENU.map(([p, t, i]) => `<a class="inset" href="@${p}">${ic(i)}${t}</a>`).join('')}</nav></div></dialog>
<dialog class="sheet bar" id="search" aria-label="Search the site"><div class="sheet-top">${ic('search')}<input id="q" type="search" placeholder="Search models, studies, pages" aria-label="Search" autocomplete="off" autofocus><button class="close" data-close type="button" aria-label="Close search">${ic('close')}</button></div><div class="scroller"><ul data-results></ul><p class="none" data-nothing hidden>Nothing matches. Try a model name, a tissue or a method.</p></div></dialog>`,
});

export const mainTag = (p, single) => `<main id="${single ? 'main-' + slug(p.path) : 'main'}" data-page="${slug(p.path)}" data-area="${slug(area(p.path))}"${single && p.path ? ' hidden' : ''}>${p.html}</main>`;

// Link previews: one picture per page in site/assets/share/, made by tools/share.py. A page without one uses the home picture.
const share = p => { const n = slug(p.path) + '.jpg', at = new URL('./assets/share/' + n, import.meta.url); return 'https://terminalbio.com/assets/share/' + (existsSync(at) ? n : p.post && existsSync(new URL('./assets/share/blog.jpg', import.meta.url)) ? 'blog.jpg' : 'home.jpg'); };
const FAV = '<link rel="icon" href="~favicon.ico" sizes="32x32"><link rel="icon" type="image/svg+xml" href="~favicon.svg"><link rel="apple-touch-icon" href="~apple-touch-icon.png">';
// Multi-page output: relative links, so it works at a domain root, a project path or from a folder.
export function renderPage(p) {
  const root = p.absolute ? '/' : '../'.repeat(p.path.split('/').filter(Boolean).length);
  const { before, after } = shell(area(p.path));
  const title = p.path === '' ? p.title : `${p.title} | terminalbio`;
  const html = `<!doctype html>
<html lang="en" data-root="${root}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(p.desc)}">${p.noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="https://terminalbio.com/${p.path}">`}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(p.desc)}"><meta property="og:type" content="${p.post ? 'article' : 'website'}"><meta property="og:site_name" content="terminalbio"><meta property="og:url" content="https://terminalbio.com/${p.path}"><meta property="og:image" content="${share(p)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#f1f3f3">
${FAV}<link rel="preload" href="~google-sans-flex.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="~glass.css"><script src="~lock.js" defer></script>${p.head || ''}</head>
<body>${before}
${mainTag(p)}
${after}${p.app || ''}
<script src="~search-index.js" defer></script><script src="~ui.js" defer></script>${p.tail || ''}</body></html>`.replaceAll(p.plain ? ' data-liquid' : '\0', '');
  return html.replace(/"@([^"]*)"/g, (_, u) => `"${(root + u) || './'}"`).replace(/"~([^"]*)"/g, `"${root}assets/$1"`).replace(/(src|href)="\/src\/uploads\//g, `$1="${root}src/uploads/`);
}

/* Blocks */
// Renders behind a hero. The first is shown; the rest load when their scale is chosen.
export const pic = names => `<div class="pic" aria-hidden="true">${names.map((n, i) => n === 'h-molecule' ? `<video class="${i ? '' : 'on'}" data-film="~h-molecule.mp4" poster="~h-molecule.webp" preload="none" muted loop playsinline></video>` : `<img class="${i ? '' : 'on'}" ${i ? 'data-src' : 'src'}="~${n}.webp" alt="">`).join('')}</div>`;
export const hero = (h, lead, { acts = '', extra = '', home = false, dock = '', art = ['h-cell'] } = {}) => `<section class="hero${home ? '' : ' sub'}">${pic(art)}<div class="say"><h1>${h}</h1><p>${lead}</p>${extra}${acts ? `<div class="acts">${acts}</div>` : ''}</div>${dock}</section>`;
export const sec = (h, lead, body, id = '') => `<section class="sec"${id ? ` id="${id}"` : ''}><div class="head"><h2>${h}</h2>${lead ? `<p>${lead}</p>` : ''}</div>${body}</section>`;
export const btn = (href, t, main = true) => `<a class="btn ${main ? 'main' : 'alt'}" href="${href}">${t}</a>`;
export const more = (href, t) => `<a class="more" href="${href}">${t}${ic(href.startsWith('http') ? 'out' : 'chev')}</a>`;
export const rows = list => `<ul class="rows glass">${list.map(([t, d, href, tag]) => { const inn = `<b>${t}</b>${tag ? tag : href ? ic('chev') : ''}${d ? `<span class="d">${d}</span>` : ''}`; return `<li>${href ? `<a class="row" href="${href}">${inn}</a>` : `<div class="row">${inn}</div>`}</li>`; }).join('')}</ul>`;
export const steps = list => `<ol class="rows num glass">${list.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>`;
export const cards = (list, n = 3) => `<div class="grid" style="--n:${n}">${list.map(([t, d, href, cta]) => `<article class="card glass"><h3>${t}</h3><p>${d}</p>${href ? more(href, cta) : ''}</article>`).join('')}</div>`;
export const pills = list => `<div class="path">${list.map(t => `<span class="pill">${t}</span>`).join('')}</div>`;
// list: [label, panelHtml, {small, scale}]
export const seg = (id, label, list, attrs = '') => ({
  bar: `<div class="seg" role="tablist" aria-label="${label}" ${attrs}>${list.map(([t, , o = {}], i) => `<button type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${!!o.on || (i === 0 && !list.some(x => x[2]?.on))}"${o.scale !== undefined ? ` data-scale="${o.scale}"` : ''}>${t}</button>`).join('')}</div>`,
  panels: list.map(([, h], i) => `<div role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}">${h}</div>`).join(''),
});
// list: [label, small, panelHtml, art]
export const split = (id, label, list, art) => `<div class="split glass"><div class="list bar" role="tablist" aria-orientation="vertical" aria-label="${label}">${list.map(([t, small], i) => `<button type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}">${t}${small ? `<small>${small}</small>` : ''}</button>`).join('')}</div><div class="panes">${list.map(([, , h, a], i) => `<div class="pane" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"><img class="art" src="~${a || art}.webp" alt="" loading="lazy"><div class="panebox bar">${h}</div></div>`).join('')}</div></div>`;
export const cta = (h, p, b, art = 'h-molecule') => `<section class="sec"><div class="close-out"><img src="~${art}.webp" alt="" loading="lazy"><h2>${h}</h2><div class="foot bar"><p>${p}</p><div class="acts">${b}</div></div></div></section>`;
