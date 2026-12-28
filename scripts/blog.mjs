import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {marked} from 'marked';
import sanitizeHtml from 'sanitize-html';
import {renderPage,hero,sec} from '../site/layout.mjs';
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The page title is the only h1, so an article that starts its sections with # moves down one level. Blank corner cells are not headers.
const tidy=h=>(/<h1[\s>]/.test(h)?h.replace(/<(\/?)h([1-5])(?=[\s>])/g,(_,c,n)=>`<${c}h${+n+1}`):h).replace(/<th([^>]*)>\s*<\/th>/g,'<td$1></td>');
export function renderBody(body){return tidy(sanitizeHtml(marked.parse(body),{allowedTags:sanitizeHtml.defaults.allowedTags.concat(['img']),allowedAttributes:{...sanitizeHtml.defaults.allowedAttributes,img:['src','alt','title','width','height'],a:['href','title']},allowedSchemes:['https','http','mailto'],allowProtocolRelative:false}));}
export function validatePost(p,file){
 const slug=basename(file,'.json');
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw Error('Article filename must use lowercase words and hyphens: '+file);
 if(p.published!==true)return null;
 for(const key of ['title','date','author','excerpt','body'])if(typeof p[key]!=='string'||!p[key].trim())throw Error(file+': missing '+key);
 if(!/^\d{4}-\d{2}-\d{2}/.test(p.date)||!Number.isFinite(Date.parse(p.date)))throw Error(file+': invalid publication date');
 if(p.cover && (!/^\/src\/uploads\/[\w /%.()-]+\.(png|jpe?g|webp|gif|avif)$/i.test(p.cover)||p.cover.includes('..')))throw Error(file+': cover must be an image in src/uploads');
 if(p.cover&&!p.cover_alt?.trim())throw Error(file+': add a cover image description');
 return {...p,slug};
}
const day=p=>new Date(p.date).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export async function loadPosts(root){
 const files=(await readdir(resolve(root,'content/posts'))).filter(f=>f.endsWith('.json'));
 const posts=[];for(const file of files){const p=validatePost(JSON.parse(await readFile(resolve(root,'content/posts',file),'utf8')),file);if(p)posts.push(p);}
 return posts.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||a.slug.localeCompare(b.slug));
}
// The editor's alt text sometimes carries caption markup; screen readers should not hear asterisks.
const alt=t=>escape(String(t||'').replace(/^\*+|\*+$/g,''));
const card=(p,h='h2')=>`<a class="post" href="@blog/${p.slug}/"><div class="cover">${p.cover?`<img loading="lazy" src="${escape(p.cover)}" alt="${alt(p.cover_alt)}">`:'<img loading="lazy" src="~h-pedigree.webp" alt="">'}</div><div class="txt"><${h}>${escape(p.title)}</${h}><p>${escape(p.excerpt)}</p><span class="soft">${escape(p.author)}, ${escape(day(p))}</span></div></a>`;
export const latest=posts=>posts.length?sec('Latest','Findings, methods and ideas in biological computation.',`<div class="posts">${posts.slice(0,2).map(p=>card(p,'h3')).join('')}</div>`):'';
export function blogPages(posts){
 const cards=posts.map(p=>card(p)).join('');
 const index={path:'blog/',title:'Blog',desc:'New findings, methods and ideas in biological computation.',scale:1,html:hero('Research, in motion','New findings, methods and ideas in biological computation.',{art:['h-tissue']})+(posts.length?`<section class="sec"><div class="posts">${cards}</div></section>`:`<section class="sec"><div class="wide glass"><h2>Our first articles are on their way</h2><p>We are preparing reporting and perspectives on biological intelligence, model building and experimental discovery.</p><div class="acts"><a class="btn main" href="@research/">Read about our research</a></div></div></section>`)};
 return [index,...posts.map(p=>{
  const mins=Math.max(1,Math.ceil(p.body.trim().split(/\s+/).length/210));
  return {path:'blog/'+p.slug+'/',title:p.title,desc:p.excerpt.slice(0,220),post:true,scale:1,html:`<article class="article glass"><a class="more" href="@blog/">All articles</a><h1>${escape(p.title)}</h1><p class="lead">${escape(p.excerpt)}</p><p class="soft" style="margin-top:16px">${escape(p.author)}, ${escape(day(p))}, ${mins} min read</p>${p.cover?`<img class="cov" src="${escape(p.cover)}" alt="${alt(p.cover_alt)}">`:''}<div class="body">${renderBody(p.body)}</div></article>`};
 })];
}
export async function buildBlog(root,out){
 const posts=await loadPosts(root),list=blogPages(posts);
 for(const p of list){await mkdir(resolve(out,p.path),{recursive:true});await writeFile(resolve(out,p.path,'index.html'),renderPage(p));}
 console.log('Blog built: '+posts.length+' published articles; drafts excluded.');
 return list;
}
