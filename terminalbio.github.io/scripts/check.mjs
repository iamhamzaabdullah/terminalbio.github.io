// Checks the built site in dist/: links, assets, anchors, duplicate ids and the XIRA3 portfolio.
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
const out=resolve('dist');let refs=0;const bad=[];
const files=(await readdir(out,{recursive:true})).filter(f=>f.endsWith('.html')&&!f.replace(/\\/g,'/').startsWith('p/'));
for(const f of files){
 const html=await readFile(resolve(out,f),'utf8');
 if(/"[@~]/.test(html))bad.push(f+': unresolved link token');
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 for(const id of new Set(ids))if(ids.filter(x=>x===id).length>1)bad.push(f+': duplicate id '+id);
 for(const [,url] of html.matchAll(/(?:href|(?:data-)?src|poster)="([^"]+)"/g)){
  if(/^(https?:|mailto:|tel:|data:)/.test(url))continue;
  const [path,hash]=url.split('#');let t=path?resolve(path.startsWith('/')?out:dirname(resolve(out,f)),'.'+(path.startsWith('/')?path:'/'+path)):resolve(out,f);
  if(path&&(path.endsWith('/')||path==='.'||path==='./'))t=resolve(t,'index.html');
  if(!(await stat(t).then(s=>s.isFile()).catch(()=>false))){bad.push(f+': broken '+url);continue;}
  if(hash&&!(await readFile(t,'utf8')).includes('id="'+hash+'"'))bad.push(f+': missing anchor '+url);
  refs++;
 }
}
const x=await readFile(resolve(out,'xira3/index.html'),'utf8');
for(const [c,n] of Object.entries({systematic:6,scoping:6,meta:4,original:10}))if([...x.matchAll(new RegExp('data-type="'+c+'"','g'))].length!==n)bad.push('Unexpected XIRA3 count: '+c);
if(bad.length){console.error(bad.join('\n'));process.exit(1);}
console.log(`PASS: ${files.length} pages, ${refs} local references, and all 26 XIRA3 studies.`);
