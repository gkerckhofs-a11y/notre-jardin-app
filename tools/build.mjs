import {build} from 'esbuild';
const production=process.env.JARDIN_PRODUCTION_BUILD==='true';
const demo={apiKey:'AIzaSyDemoNotARealFirebaseKey000000000',authDomain:'demo-notre-jardin.firebaseapp.com',projectId:'demo-notre-jardin',appId:'1:000000000000:web:0000000000000000000000'};
let config;
try{config=process.env.FIREBASE_WEB_CONFIG?JSON.parse(process.env.FIREBASE_WEB_CONFIG):demo}catch{throw new Error('Invalid Firebase web configuration')}
if(production&&(!process.env.FIREBASE_WEB_CONFIG||!process.env.FIREBASE_PROJECT_ID||config.projectId!==process.env.FIREBASE_PROJECT_ID||config===demo||!config.apiKey||!config.authDomain||!config.appId))throw new Error('Production configuration missing or mismatched');
const vapid=process.env.FIREBASE_VAPID_KEY||'';
if(vapid&&!/^[A-Za-z0-9_-]{87}$/.test(vapid))throw new Error('Invalid public VAPID key');
await build({entryPoints:['src/main.js'],bundle:true,format:'esm',minify:true,outfile:'public/connected.js',define:{__FIREBASE_CONFIG__:JSON.stringify(config),__JARDIN_VAPID_KEY__:JSON.stringify(vapid),__JARDIN_AI_ENABLED__:JSON.stringify(process.env.JARDIN_AI_ENABLED==='true')}});
await build({entryPoints:['src/push-sw.mjs'],bundle:true,format:'iife',minify:true,outfile:'public/sw.js',define:{__FIREBASE_CONFIG__:JSON.stringify(config),__JARDIN_VAPID_KEY__:JSON.stringify(vapid)}});
