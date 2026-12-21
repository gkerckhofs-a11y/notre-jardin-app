import {localDay} from './experience.mjs';
export const roles20={refuge:'Communication de couple',library:'Culture générale',boudoir:'Complicité et désir'};
export const blankProfile=()=>({prefs:'',tracking:false,tips:false,days:{}});
export function week(day=localDay()){
 const d=new Date(day+'T12:00:00Z');
 return Array.from({length:7},(_,i)=>new Date(d.getTime()-(6-i)*86400000).toISOString().slice(0,10));
}
export function profileOf(v,day=localDay()){
 const p=blankProfile();p.tips=v?.tips===true;p.tracking=v?.tracking===true;
 if(typeof v?.prefs==='string')p.prefs=v.prefs.slice(0,180);
 if(p.tracking)for(const d of week(day)){
  const a=v.days?.[d];if(Array.isArray(a)&&a.length===2&&a.every(i=>Number.isInteger(i)&&i>=0&&i<8))p.days[d]=a;
 }
 return p;
}
export function summary(g,day=localDay()){
 const days=week(day),rows=days.map(d=>g.care?.days?.[d]||{});
 const sum=k=>rows.reduce((n,r)=>n+(r[k]||0),0);
 return [['Météos partagées',sum('mood')],['Attentions avec un mot',sum('attention')],['Jours de dialogue au Refuge',sum('dialogue')],['Moments confirmés à deux',sum('exercise')+sum('moment')+sum('activity')],['Souvenirs',sum('memory')]];
}
export function suggestion(p,day=localDay()){
 if(!p.tips)return '';
 const ideas=['Remercie l’autre pour un geste précis de cette semaine.','Propose une chanson à écouter ou à danser ensemble.','Demande quel petit plaisir partager ce soir.','Partage un souvenir qui te fait sourire.','Accorde dix minutes à un sujet qui passionne l’autre.','Propose une promenade à deux, sans téléphone.','Écris une qualité que tu admires chez l’autre.'];
 if([3,5,6].includes(p.days[day]?.[0]))return 'Si tu en as envie, partage un besoin simple ou demande un peu de calme.';
 if(/dans(e|er)|tango/i.test(p.prefs)&&new Date(day).getUTCDay()%2===0)return ideas[1];
 return ideas[new Date(day).getUTCDay()];
}
export function parseRound(v){
 if(v?.v!==1)return null;
 if(v.kind==='start'&&typeof v.topic==='string'&&v.topic.trim()&&v.topic.length<=90&&typeof v.first==='string'&&v.first.trim()&&v.first.length<=160)return {v:1,kind:'start',first:v.first,topic:v.topic};
 if(['done','stop'].includes(v.kind)&&typeof v.target==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v.target))return {v:1,kind:v.kind,target:v.target};
 return null;
}
export function availableRound(e,events,now=Date.now()){
 const age=now-e?.date?.getTime();
 return e?.round?.kind==='start'&&age>=0&&age<86400000&&!events.some(x=>x.room===e.room&&x.round?.target===e.id);
}
export function roundRequest(e,second){
 if(!second.trim()||second.length>160)throw Error('Contribution invalide');
 const instruction={refuge:'Reformule les deux besoins sans arbitrer. Propose une question à chacun et une pause possible.',library:'Croise nos deux points de vue et propose une question de débat à chacun.',boudoir:'Respecte toutes les limites. Suggère une idée facultative ou une pause, sans présumer un accord.'}[e.room];
 return {room:e.room,mode:'salon',topic:e.round.topic,question:instruction+'\nA : '+e.round.first+'\nB : '+second.trim(),consent:true};
}
