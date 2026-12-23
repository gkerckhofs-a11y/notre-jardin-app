import {plants} from '../src/garden17.mjs';
import {build} from 'esbuild';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
const env=process.env;
const cfg=JSON.parse(env.LOVEGARDEN_WEB_CONFIG||'null');
if(cfg && (!/^lovegarden-[a-z0-9-]+$/.test(cfg.projectId)||!cfg.apiKey||!cfg.appId||
 cfg.authDomain!==cfg.projectId+'.firebaseapp.com'))throw Error('Use a dedicated LoveGarden project');
const config=cfg||{projectId:'demo-lovegarden',apiKey:'demo',appId:'demo',authDomain:'demo-lovegarden.firebaseapp.com'};
const out='commercial/dist';
for(const dir of ['public/plants','functions'])await mkdir(out+'/'+dir,{recursive:true});
for(const id of ['ground','rose','wildflowers','maple','oak','bench','pond','lavender','pergola','greenhouse',...Object.keys(plants)]){
 const file='public/plants/'+id+'.webp';
 await copyFile(file,out+'/'+file);
}
for(const f of ['garden.jpg','icon-192.png','icon-512.png','style.css'])await copyFile('public/'+f,out+'/public/'+f);
const brand=s=>s.replaceAll('Notre Jardin','LoveGarden');
for(const f of ['index.html','manifest.webmanifest']){
 const source=brand(await readFile('public/'+f,'utf8'))
 .replace('Version 2.0 · Espace privé','2.2 · Le Ludificateur')
 .replace('<button class="round" data-go="settings" aria-label="Réglages">⚙</button>','<div style="display:flex;gap:4px;align-items:center"><button id="couple" class="secondary" hidden>Mon couple</button><button class="round" data-go="settings" aria-label="Réglages">⚙</button></div>')
 .replace(/<link rel="apple-touch-icon"[^>]+>|<meta name="apple-mobile-web-app-capable"[^>]+>/g,'')
 .replace('</head>','<style>#couple[hidden]{display:none}#account{max-height:85dvh;overflow:auto}#account .actions{flex-wrap:wrap}header:has(#couple[hidden]) .round{display:none}@media(max-width:440px){header{flex-wrap:wrap;gap:8px}#couple{padding:9px;font-size:13px}}</style></head>')
 .replace('<body>','<body><dialog id="account"></dialog>')
 .replace('connected.js?v=200','lovegarden.js');
 await writeFile(out+'/public/'+f,source);
}
await build({entryPoints:['commercial/start.mjs'],bundle:true,format:'esm',minify:true,outfile:out+'/public/lovegarden.js',
 define:{__PLAY_ENABLED__:JSON.stringify(!!cfg&&env.PLAY_ENABLED==='true'),__LOVEGARDEN__:'true',__FIREBASE_CONFIG__:JSON.stringify(config),__JARDIN_VAPID_KEY__:"''",__JARDIN_AI_ENABLED__:'false'},
 plugins:[{name:'lovegarden',setup(b){b.onLoad({filter:/[/\\]src[/\\].*\.(mjs|js)$/},async({path})=>({contents:brand(await readFile(path,'utf8'))}))}}]});
await build({entryPoints:['src/push-sw.mjs'],bundle:true,format:'iife',minify:true,outfile:out+'/public/sw.js',define:{__FIREBASE_CONFIG__:JSON.stringify(config),__JARDIN_VAPID_KEY__:"''"}});
for(const file of ['package.json','package-lock.json'])await copyFile('functions/'+file,out+'/functions/'+file);
for(const file of ['index.cjs','membership.cjs','play.cjs','billing.cjs'])await copyFile('commercial/'+file,out+'/functions/'+file);
await copyFile('commercial/firestore.rules',out+'/firestore.rules');
await writeFile(out+'/firebase.json',JSON.stringify({hosting:{public:'public',headers:[{source:'**',headers:[{key:'Cache-Control',value:'no-store'},{key:'Referrer-Policy',value:'no-referrer'}]}]},firestore:{rules:'firestore.rules'},functions:[{source:'functions',codebase:'lovegarden'}]}));

for(const name of ['package.json','package-lock.json']){
 const path=out+'/functions/'+name;
 const json=JSON.parse(await readFile(path,'utf8'));
 (json.packages?.['']||json).dependencies['google-auth-library']='11.4.1';
 await writeFile(path,JSON.stringify(json,null,2));
}
