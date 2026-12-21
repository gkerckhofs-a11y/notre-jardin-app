// Invitations are suggestions, never obligations; no points or intimacy ranking.
export const challenges=[
 {id:'compliment',category:'Flirt',icon:'✦',title:'Un compliment inattendu',detail:'Dis à ton partenaire ce qui te plaît chez lui ou elle, aujourd’hui.'},
 {id:'regard',category:'Flirt',icon:'♡',title:'Un regard complice',detail:'Si vous en avez tous les deux envie, prenez un petit moment pour vous regarder et sourire.'},
 {id:'message',category:'Flirt',icon:'✉',title:'Un mot qui fait rougir',detail:'Écris un petit message séduisant ou une pensée tendre que l’autre pourra découvrir à son rythme.'},
 {id:'danse',category:'Tendresse',icon:'♫',title:'Une danse rien qu’à nous',detail:'Choisissez une chanson et proposez-vous de danser ensemble, sans autre attente.'},
 {id:'baiser',category:'Tendresse',icon:'♥',title:'Un baiser choisi',detail:'Demande un baiser. Si l’envie est partagée à cet instant, prenez le temps de l’apprécier.'},
 {id:'massage',category:'Tendresse',icon:'❦',title:'Une pause douceur',detail:'Propose un massage des mains ou des épaules. L’autre choisit ce qui lui convient, ou peut décliner.'},
 {id:'rendezvous',category:'Surprise',icon:'☾',title:'Un rendez-vous secret',detail:'Imagine un rendez-vous à deux, avec une ambiance et un lieu dont vous avez tous les deux envie.'},
 {id:'tenue',category:'Surprise',icon:'✧',title:'Se faire beau ou belle',detail:'Choisis une tenue dans laquelle tu te sens bien et propose un moment ensemble, sans attente particulière.'},
 {id:'musique',category:'Surprise',icon:'♪',title:'Notre chanson du soir',detail:'Choisissez chacun une chanson qui vous évoque l’autre et écoutez-les ensemble.'},
 {id:'souvenir',category:'Flirt',icon:'♡',title:'Un souvenir de séduction',detail:'Raconte un moment où tu t’es senti·e particulièrement attiré·e par ton partenaire.'},
 {id:'ambiance',category:'Surprise',icon:'✦',title:'Une ambiance à deux',detail:'Prépare une lumière douce, une musique ou une boisson que votre partenaire aime, si vous avez envie de vous retrouver.'},
 {id:'proximite',category:'Tendresse',icon:'❋',title:'La proximité à notre rythme',detail:'Demandez-vous ce qui vous ferait plaisir : se tenir la main, un câlin, discuter ou simplement rester ensemble.'}
];
export const challengeById=id=>challenges.find(c=>c.id===id);
const actions={accept:'Avec plaisir, si nous en avons toujours envie au moment venu.',decline:'Pas maintenant. Merci de respecter mon rythme.',cancel:'Je retire cette proposition.',close:'Je souhaite terminer ce moment.'};
const targetOk=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
export function parseBoudoir(v){
 if(!v||v.version!==1)return null;
 if(v.kind==='invite'&&(v.challenge==='custom'||challengeById(v.challenge))&&typeof v.note==='string'&&v.note.length<=600&&(v.challenge!=='custom'||v.note.trim()))return {version:1,kind:'invite',challenge:v.challenge,note:v.note};
 if(v.kind==='reply'&&targetOk(v.target)&&Object.hasOwn(actions,v.action))return {version:1,kind:'reply',target:v.target,action:v.action};
 return null;
}
export function desireEvent(challenge,note=''){
 const e=parseBoudoir({version:1,kind:'invite',challenge,note:typeof note==='string'?note.trim():null});
 if(!e)throw Error('Proposition invalide');
 const c=challengeById(challenge);
 return {kind:'message',room:'boudoir',text:(c?c.title+' — '+c.detail:'Une envie personnelle')+(e.note?'\n'+e.note:''),boudoir:e};
}
export function desireReply(target,action){
 const e=parseBoudoir({version:1,kind:'reply',target,action});
 if(!e)throw Error('Réponse invalide');
 return {kind:'message',room:'boudoir',text:actions[action],boudoir:e};
}
export function desireActions(invite,uid){
 if(!invite?.date||!uid)return [];
 if(invite.status==='pending')return invite.uid===uid?['cancel']:['accept','decline'];
 if(invite.status==='accepted')return ['close'];
 return [];
}
const transitions={accept:'accepted',decline:'declined',cancel:'cancelled',close:'closed'};
export function desireInvitations(events){
 const ordered=events.filter(e=>e.kind==='message'&&e.room==='boudoir'&&e.boudoir).slice().sort((a,b)=>(a.date?.getTime()??Infinity)-(b.date?.getTime()??Infinity)||String(a.id).localeCompare(String(b.id)));
 const map=new Map();
 for(const e of ordered)if(e.boudoir.kind==='invite'&&targetOk(e.id)&&e.uid)map.set(e.id,{...e,status:'pending'});
 for(const e of ordered)if(e.boudoir.kind==='reply'&&e.date){
  const cur=map.get(e.boudoir.target);
  if(cur&&desireActions(cur,e.uid).includes(e.boudoir.action)&&e.date>=cur.date)map.set(cur.id,{...cur,status:transitions[e.boudoir.action]});
 }
 return [...map.values()].reverse();
}
