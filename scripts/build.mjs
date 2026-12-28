// Builds the site into dist/. With --preview it also writes preview/: the same pages in one HTML file with hash routes.
import {cp,mkdir,rm,writeFile,readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {buildBlog,loadPosts,latest} from './blog.mjs';
import {renderPage,mainTag,shell,slug,esc} from '../site/layout.mjs';
import {pages,notFound,studies} from '../site/pages.mjs';
import {geno} from '../site/geno.mjs';
import {buildConsole,consolePath} from './console.mjs';
const root=process.cwd(),out=resolve(root,'dist');
const put=async(p,s)=>{await mkdir(dirname(p),{recursive:true});await writeFile(p,s);};
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await cp(resolve(root,'site/assets'),resolve(out,'assets'),{recursive:true});
for(const d of ['p','src'])await cp(resolve(root,d),resolve(out,d),{recursive:true});
await cp(resolve(root,'site/assets/favicon.ico'),resolve(out,'favicon.ico'));
for(const f of ['CNAME','.nojekyll'])await cp(resolve(root,f),resolve(out,f)).catch(e=>{if(e.code!=='ENOENT')throw e;});
pages[0].html=pages[0].html.replace('{{latest}}',latest(await loadPosts(root)));
for(const p of pages)await put(resolve(out,p.path,'index.html'),renderPage(p));
await put(resolve(out,geno.path,'index.html'),renderPage(geno));
await buildConsole(root,out);
await put(resolve(out,'404.html'),renderPage(notFound));
const blog=await buildBlog(root,out),all=[...pages,...blog];

// Search index: every public page and all XIRA3 studies.
const kind={systematic:'Systematic review',scoping:'Scoping review',meta:'Meta-analysis',original:'Original research'};
const index=[...all.filter(p=>!p.noindex).map(p=>({p:p.path,t:p.path?p.title:'Home',d:p.desc,k:p.post?'Article':'Page'})),{p:geno.path,t:'geno',d:geno.desc,k:'Tool'},{p:consolePath,t:'ARCARUPA Nusantara console',d:'The acquisition console, open for training and demonstration.',k:'Tool'},...studies.map(s=>({p:s.link||'xira3/'+(s.id?'#'+s.id:''),t:s.title,d:s.text,k:kind[s.type]}))];
// geno and the console run outside the one-page preview.
const GENO='https://claude.ai/artifact/B8n47ephbUyXLf5LwKthET';
const CONSOLE='https://terminalbio.com/arcarupa/console/';
const indexJs='window.TB_INDEX='+JSON.stringify(index)+';';
await put(resolve(out,'assets/search-index.js'),indexJs);

// Old addresses keep working.
for(const [from,to] of [...['about','applications','contact','models','platform','research','xira3','xira40'].map(n=>[n+'.html',n+'/']),['keplerhealth.html','kuiperhealth/'],['keplerhealth/index.html','kuiperhealth/']]){
 await put(resolve(out,from),`<!doctype html><html lang="en"><meta charset="utf-8"><title>Moved</title><link rel="icon" href="/favicon.ico"><script src="/assets/lock.js"></script><meta http-equiv="refresh" content="0;url=/${to}"><link rel="canonical" href="https://terminalbio.com/${to}"><p>This page moved to <a href="/${to}">terminalbio.com/${to}</a>.</p></html>`);
}
const live=all.filter(p=>!p.noindex);
await put(resolve(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+live.map(p=>`<url><loc>https://terminalbio.com/${p.path}</loc></url>`).join('')+'</urlset>');
await put(resolve(out,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: https://terminalbio.com/sitemap.xml\n');
console.log(`Site built: ${all.length+1} pages, ${index.length} search entries.`);

if(process.argv.includes('--preview')){
 const dir=resolve(root,'preview');await rm(dir,{recursive:true,force:true});await mkdir(dir,{recursive:true});
 const {before,after}=shell('');
 let html=`${before.replace('href="#main"','href="#home"')}\n${live.map(p=>mainTag(p,true)).join('\n')}\n${after}`;
 html=html.replaceAll('"@p/geno/"',`"${GENO}"`).replaceAll('"@arcarupa/console/"',`"${CONSOLE}"`).replace(/"@([^"]*)"/g,(_,u)=>{const [p,h]=u.split('#');return `"#${slug(p)}${h?'--'+h:''}"`;}).replace(/"~([^"]*)"/g,'"$1"').replace(/"\/src\/uploads\/([^"]*)"/g,'"$1"');
 const read=f=>readFile(resolve(root,'site/assets',f),'utf8');
 await put(resolve(dir,'index.html'),`<!doctype html>
<html lang="en" data-single><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>terminalbio redesign</title><link rel="icon" type="image/svg+xml" href="favicon.svg">
<meta name="claude:search" content="A website redesign for terminalbio, a computational biology startup. Bright, quiet pages with large type, ray-traced glass sculptures of molecules, cells, tissue and the body, and translucent glass controls. Visitors switch scale, search 30 studies and browse every page.">
<style>${await read('glass.css')}</style></head><body>${html}
<script>window.TB_INDEX=${JSON.stringify(index.filter(e=>e.k!=='Tool'))};</script><script>${await read('ui.js')}</script></body></html>`);
 const used=new Set([...html.matchAll(/"([\w-]+\.(?:webp|mp4|svg))"/g)].map(m=>m[1]).concat('google-sans-flex.woff2','favicon.svg'));
 for(const f of used)await cp(resolve(root,'site/assets',f),resolve(dir,f)).catch(()=>cp(resolve(root,'src/uploads',f),resolve(dir,f)));
}
