import {localDay} from './experience.mjs';
import {totalDiscoveries} from './library.mjs';
export const zones=[['Le jardin des possibles',0],['Le jardin de la tendresse',50],['Le jardin de la complicité',150],['Le jardin des rêves',300],['Le jardin des amoureux',600]];
export const weights={mood:1,attention:2,dialogue:3,exercise:5,moment:5,activity:8,memory:3};
export const caps={mood:2,attention:2,dialogue:1,exercise:1,moment:1,activity:1,memory:1};
export const actions={exercise:'Un exercice partagé',moment:'Un moment de complicité',activity:'Une activité ensemble'};
export const plants={
 sunflower:['Tournesol de la lumière',94,'seeds',5],jasmine:['Jasmin des confidences',90,'dialogue',2],cherry:['Cerisier des beaux jours',128,'seeds',50],twins:['Arbre des deux cœurs',135,'seeds',600],tulip:['Tulipes de la tendresse',85,'seeds',15],
 daisy:['Marguerites des petits gestes',85,'attention',2],peony:['Pivoine de la reconnaissance',92,'attention',5],hydrangea:['Hortensia de la patience',92,'seeds',75],mimosa:['Mimosa de la joie',126,'seeds',100],wisteria:['Glycine des rêves',132,'seeds',300],
 rosemary:['Romarin des souvenirs',87,'memory',3],mint:['Menthe de la fraîcheur',85,'seeds',25],iris:['Iris de l’apaisement',88,'exercise',3],poppy:['Coquelicots de l’élan',87,'seeds',125],lily:['Lys de la confiance',91,'dialogue',10],
 olive:['Olivier de la durée',130,'seeds',400],apple:['Pommier des projets',126,'activity',3],lemon:['Citronnier de la curiosité',120,'discoveries',3],pear:['Poirier du partage',124,'seeds',200],fig:['Figuier des moments doux',124,'moment',3],
 camellia:['Camélia de l’admiration',98,'types',6],magnolia:['Magnolia de l’intimité',130,'seeds',500],forgetmenot:['Myosotis de la mémoire',87,'memory',10],nasturtium:['Capucines de l’aventure',88,'activity',1],crocus:['Crocus du renouveau',82,'mood',4]
};
const dayOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
const count=(n,max=1000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:0;
const keys=Object.keys(weights);
export function cleanCare(c={},today=localDay()){
 c=c||{};const since=dayOK(c.since)&&c.since<=today?c.since:today;
 const out={since,counts:Object.fromEntries(keys.map(k=>[k,count(c.counts?.[k])])),days:{},types:[],unlocked:{},planted:{}};
 for(const [d,row] of Object.entries(c.days||{}).filter(([d])=>dayOK(d)&&d>=since&&d<=today).sort().slice(-15))out.days[d]=Object.fromEntries(keys.map(k=>[k,count(row?.[k],caps[k])]));
 out.types=[...new Set(Array.isArray(c.types)?c.types.filter(t=>['love','gratitude','desire','admiration','tenderness','complicity'].includes(t)):[])];
 for(const [id,d] of Object.entries(c.unlocked||{}))if(Object.hasOwn(plants,id)&&dayOK(d))out.unlocked[id]=d;
 for(const [id,v] of Object.entries(c.planted||{}))if(/^[a-z]+$/.test(id)&&dayOK(v?.date))out.planted[id]={date:v.date,...(typeof v.memory==='string'&&/^[\w-]{1,128}$/.test(v.memory)?{memory:v.memory}:{})};
 return out;
}
export function seeds(g){return 3*g.growth+5*totalDiscoveries(g)+keys.reduce((n,k)=>n+weights[k]*(g.care?.counts?.[k]||0),0)}
export function metric(g,k){return k==='seeds'?seeds(g):k==='discoveries'?totalDiscoveries(g):k==='types'?g.care.types.length:g.care.counts[k]||0}
const reasons={seeds:'graines',attention:'attentions personnalisées',dialogue:'journées de dialogue à deux',exercise:'exercices partagés',moment:'moments de complicité partagés',activity:'activités partagées',memory:'souvenirs',mood:'météos partagées',discoveries:'découvertes à deux',types:'types d’attentions'};
export function plantReason(id){const p=plants[id];return p?p[3]+' '+reasons[p[2]]:'Plante ou décor historique'}
export function reconcile(g,events,weather,today=localDay()){
 const old=JSON.stringify(g.care);g.care=cleanCare(g.care,today);const c=g.care;
 // Only recent server-confirmed activity, monotonically credited even after deletion.
 const cutoff=new Date(today+'T12:00:00Z');cutoff.setUTCDate(cutoff.getUTCDate()-14);const floor=cutoff.toISOString().slice(0,10);
 const days=new Map();
 function row(e){if(!e.date||!e.uid)return null;const d=localDay(e.date);if(d<c.since||d<floor||d>today)return null;if(!days.has(d))days.set(d,{});return days.get(d)}
 function hit(r,k,uid){(r[k]??=new Set()).add(uid)}
 for(const e of weather){const r=row(e);if(r)hit(r,'mood',e.uid)}
 for(const e of events){const r=row(e);if(!r)continue;
  if(e.kind==='attention'){if(!c.types.includes(e.type))c.types.push(e.type);if(e.text.trim())hit(r,'attention',e.uid)}
  if(e.kind==='message'&&e.room==='refuge'&&!e.refuge&&!e.round&&!e.ai&&e.text.trim())hit(r,'dialogue',e.uid);
  if(e.kind==='memory')hit(r,'memory',e.uid);
  if(e.kind==='care'&&Object.hasOwn(actions,e.action))hit(r,e.action,e.uid);
 }
 for(const [d,r] of days){const previous=c.days[d]??={};for(const k of keys){const n=['dialogue','exercise','moment','activity'].includes(k)?Number((r[k]?.size||0)>=2):Math.min(caps[k],r[k]?.size||0);const v=previous[k]||0;if(n>v){c.counts[k]+=n-v;previous[k]=n}}}
 c.days=Object.fromEntries(Object.entries(c.days).filter(([d])=>d>=floor).sort().map(([d,r])=>[d,Object.fromEntries(keys.map(k=>[k,r[k]||0]))]));
 const unlocked=[];
 for(const [id,p] of Object.entries(plants))if(!c.unlocked[id]&&metric(g,p[2])>=p[3]){c.unlocked[id]=today;if(!g.stock[id]&&!Object.values(g.placed).includes(id))g.stock[id]=1;unlocked.push(id)}
 return {changed:old!==JSON.stringify(c),unlocked}
}
