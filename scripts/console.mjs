// Puts the ARCARUPA Nusantara acquisition console at /arcarupa/console/.
// site/console/index.html is the console exactly as released, so a new release can simply replace it.
// Everything the website adds is applied here, and the build stops if the console no longer matches.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const consolePath='arcarupa/console/';

export function dressConsole(html,study={},{assets='../../assets/',home='../'}={}){
 const swap=(from,to)=>{const n=html.split(from).length-1;if(n!==1)throw Error(`Console changed: expected one "${String(from).slice(0,60)}", found ${n}`);html=html.replace(from,()=>to);};
 const v=k=>String(study[k]??'').trim();
 const ready=['ethicsCommittee','protocolNumber','dataController','contact'].every(v);
 swap('<html lang="id">','<html lang="en">');
 swap('<link rel="manifest"',`<meta name="robots" content="noindex,nofollow"><meta name="description" content="The ARCARUPA Nusantara acquisition console, open for training and demonstration."><meta property="og:title" content="ARCARUPA Nusantara acquisition console"><meta property="og:description" content="Open for training and demonstration only."><meta property="og:image" content="https://terminalbio.com/assets/share/arcarupa-console.jpg"><meta name="twitter:card" content="summary_large_image">
<script src="${assets}lock.js"></script>
<link rel="icon" href="${assets}favicon.ico" sizes="32x32"><link rel="icon" type="image/svg+xml" href="${assets}favicon.svg">
<link rel="manifest"`);
 // console.css carries the site's design system over the console's own styles.
 swap('</style>\n</head>','</style>\n<link rel="stylesheet" href="console.css">\n</head>');
 // The mark leads back to the project page.
 const open='<div class="bar">\n      <svg class="mark"',i=html.indexOf(open);
 if(i<0)throw Error('Console changed: header mark not found');
 const end=html.indexOf('</svg>',i)+6;
 html=html.slice(0,i)+`<div class="bar">\n      <a class="home" href="${home}" aria-label="Back to the ARCARUPA page">`+html.slice(i+open.indexOf('<svg'),end).replace('role="img"\n           aria-label="terminalbio"','aria-hidden="true"')+'</a>'+html.slice(end);
 if(ready){
  for(const [k,t] of [['ethicsCommittee','ethics committee'],['protocolNumber','protocol number'],['dataController','controller'],['contact','contact']])swap(`<span data-fill>[${t}]</span>`,esc(v(k)));
 }else{
  // Never state an approval the study has not recorded.
  swap('<main class="page">','<main class="page">\n<p class="demo-note" role="note"><b>Training and demonstration only.</b> No ethics approval is recorded for this console. Do not enrol or photograph a real child.</p>');
  swap(`Conducted under the approval
      of <span data-fill>[ethics committee]</span>, protocol
      <span data-fill>[protocol number]</span>. Taking part is voluntary.`,`No ethics approval is recorded for this
      console yet, so it must not be used with real participants. The rules
      below apply once the study is approved. Taking part is voluntary.`);
  swap(`Data controller:
      <span data-fill>[controller]</span>. Questions, complaints or a
      request to withdraw: <span data-fill>[contact]</span>.`,`Not named yet. Both will
      be stated here before any participant is enrolled.`);
 }
 if(html.includes('data-fill>'))throw Error('Console still has an unfilled field');
 return {html,ready};
}

export async function buildConsole(root,out){
 const src=resolve(root,'site/console'),to=resolve(out,consolePath);
 const {html,ready}=dressConsole(await readFile(resolve(src,'index.html'),'utf8'),JSON.parse(await readFile(resolve(src,'study.json'),'utf8')));
 await mkdir(to,{recursive:true});
 await writeFile(resolve(to,'index.html'),html);
 await cp(resolve(src,'console.css'),resolve(to,'console.css'));
 await cp(resolve(src,'manifest.webmanifest'),resolve(to,'manifest.webmanifest'));
 await cp(resolve(src,'vision'),resolve(to,'vision'),{recursive:true});
 await cp(resolve(src,'icons'),resolve(to,'icons'),{recursive:true});
 console.log(`Console built: ${ready?'study details filled in':'training and demonstration only (site/console/study.json is incomplete)'}.`);
}
