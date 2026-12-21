// The Refuge uses ordinary encrypted chat messages plus optional, versioned metadata.
// Older clients still read the human-readable text, without exposing metadata to Firestore.
export const invitationKinds=Object.freeze({
 talk:{icon:'💬',label:'Un moment pour parler',intro:'J’aimerais que nous prenions un moment pour parler, si tu en as envie.'},
 listen:{icon:'👂',label:'Un moment d’écoute',intro:'J’aimerais être écouté·e sans que nous cherchions forcément une solution.'},
 pause:{icon:'🌿',label:'Une pause',intro:'J’ai besoin de faire une pause. Il ne faut pas attendre un accord pour prendre de l’espace.'},
 ritual:{icon:'🤝',label:'Un moment pour se retrouver',intro:'J’aimerais que nous prenions un moment pour nous retrouver, si nous en avons tous les deux envie.'}
});
export const exercises=Object.freeze([
 {id:'needs',title:'Dire ce dont j’ai besoin',desc:'Exprimer ce que je ressens sans attribuer une intention à l’autre.',steps:[
  {title:'Ce que je remarque',detail:'Décris un fait concret, sans « toujours » ni « jamais ».',starter:'Quand…'},
  {title:'Ce que je ressens',detail:'Nomme ton propre ressenti, même si plusieurs émotions coexistent.',starter:'Je me sens…'},
  {title:'Ce dont j’ai besoin',detail:'Dis ce qui t’aiderait, sans exiger une réponse immédiate.',starter:'J’aurais besoin de…'},
  {title:'Une proposition ouverte',detail:'Propose quelque chose que l’autre peut accepter, décliner ou adapter.',starter:'Est-ce qu’on pourrait… ?'}]},
 {id:'listen',title:'S’écouter à tour de rôle',desc:'Faire de la place à chacun, sans chercher à gagner la discussion.',steps:[
  {title:'Se mettre d’accord',detail:'Vérifiez que vous avez tous les deux envie et le temps de faire cet exercice.',starter:'Est-ce un bon moment pour nous écouter ?'},
  {title:'Parler et écouter',detail:'L’un parle à son rythme, l’autre écoute sans interrompre. Vous pouvez arrêter à tout moment.',starter:'Ce que j’aimerais te dire…'},
  {title:'Reformuler sans interpréter',detail:'Vérifie que tu as bien compris avant de donner ton propre point de vue.',starter:'Si je comprends bien, tu te sens… Est-ce juste ?'},
  {title:'Changer de rôle',detail:'Laissez de la place à l’autre, s’il en a envie.',starter:'Je suis disponible pour t’écouter, si tu le souhaites.'}]},
 {id:'reconnect',title:'Se retrouver après une tempête',desc:'Rouvrir une porte, sans exiger un pardon ni minimiser une blessure.',steps:[
  {title:'Vérifier le moment',detail:'Ne reprenez pas tant que l’un de vous a besoin de temps ou ne se sent pas à l’aise.',starter:'Est-ce que tu te sens prêt·e à en reparler ?'},
  {title:'Reconnaître sa part',detail:'Tu peux reconnaître un geste ou des mots dont tu regrettes l’effet, sans demander à l’autre de passer à autre chose.',starter:'Je reconnais que… et je regrette…'},
  {title:'Dire ce qui aiderait',detail:'Cherchez un petit pas réaliste, sans faire de promesse que vous ne pouvez pas tenir.',starter:'Pour la suite, ce qui pourrait nous aider, c’est…'},
  {title:'Laisser du temps',detail:'Un désaccord peut rester ouvert. Vous pouvez vous arrêter ici.',starter:'Merci d’avoir pris ce temps. Nous pouvons reprendre plus tard.'}]},
 {id:'weekly',title:'Notre rendez-vous de la semaine',desc:'Un temps choisi pour partager un bon moment, un besoin et une envie.',steps:[
  {title:'Un moment précieux',detail:'Chacun peut raconter une petite chose qui lui a fait du bien.',starter:'Cette semaine, j’ai aimé…'},
  {title:'Un besoin à entendre',detail:'Partagez ce qui a été plus difficile, si vous le souhaitez.',starter:'Ces derniers jours, j’aurais aimé…'},
  {title:'Une envie pour la suite',detail:'Proposez une petite chose à vivre ensemble, sans obligation.',starter:'J’aimerais que nous…'}]}
]);
export const questions=Object.freeze([
 'Qu’est-ce qui t’a fait du bien entre nous cette semaine ?',
 'Quand te sens-tu le plus écouté·e par moi ?',
 'De quoi aurais-tu besoin aujourd’hui, même d’une toute petite chose ?',
 'Quel souvenir de nous te fait sourire ?',
 'Qu’est-ce qui te ferait te sentir davantage compris·e ?',
 'Qu’aimerais-tu que nous prenions le temps de faire ensemble ?',
 'Y a-t-il quelque chose que tu aimerais me dire sans que je te propose une solution ?',
 'Quel petit geste pourrait rendre notre quotidien plus doux ?'
]);
const actionLabels={accept:'J’accepte cette proposition.',decline:'Pas maintenant, merci de respecter mon rythme.',withdraw:'Je retire ma proposition.',close:'Je souhaite terminer ce rendez-vous ou en reparler plus tard.'};
const validTarget=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
export function parseRefuge(v){
 if(!v||v.version!==1)return null;
 if(v.kind==='invite'&&Object.hasOwn(invitationKinds,v.type)&&typeof v.note==='string'&&v.note.length<=600&&(v.at===null||typeof v.at==='number'&&Number.isSafeInteger(v.at)&&v.at>0&&v.at<=8640000000000000))return {version:1,kind:'invite',type:v.type,note:v.note,at:v.at};
 if(v.kind==='reply'&&validTarget(v.target)&&Object.hasOwn(actionLabels,v.action))return {version:1,kind:'reply',target:v.target,action:v.action};
 return null;
}
export function inviteEvent(type,note='',date='',now=Date.now()){
 if(!Object.hasOwn(invitationKinds,type)||typeof note!=='string'||note.length>600)throw Error('Invitation invalide');
 const at=date?Date.parse(date):null;
 if(at!==null&&(!Number.isFinite(at)||at<=now||at>now+366*86400000))throw Error('Choisis un moment futur, dans l’année qui vient.');
 const item=invitationKinds[type],clean=note.trim();
 const time=at===null?'':'\nMoment proposé : '+new Intl.DateTimeFormat('fr-BE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Brussels'}).format(new Date(at))+' (Belgique).';
 return {kind:'message',room:'refuge',text:item.icon+' '+item.label+'\n'+item.intro+time+(clean?'\n'+clean:''),refuge:{version:1,kind:'invite',type,note:clean,at}};
}
export function replyEvent(target,action){
 if(!validTarget(target)||!Object.hasOwn(actionLabels,action))throw Error('Réponse invalide');
 return {kind:'message',room:'refuge',text:actionLabels[action],refuge:{version:1,kind:'reply',target,action}};
}
export function allowedActions(invite,uid){
 if(!invite?.date||!uid)return [];
 if(invite.status==='pending')return invite.uid===uid?['withdraw']:['accept','decline'];
 if(invite.status==='accepted')return ['close'];
 return [];
}
const transitions={accept:'accepted',decline:'declined',withdraw:'withdrawn',close:'closed'};
export function invitations(events){
 // Firestore delivers descending timestamps. Sort chronologically with a stable
 // identifier tie-break; unconfirmed replies remain pending until acknowledged.
 const ordered=events.filter(e=>e.kind==='message'&&e.room==='refuge'&&e.refuge)
  .slice().sort((a,b)=>(a.date?.getTime()??Infinity)-(b.date?.getTime()??Infinity)||String(a.id).localeCompare(String(b.id)));
 const map=new Map();
 for(const e of ordered)if(e.refuge.kind==='invite'&&validTarget(e.id)&&e.uid)map.set(e.id,{...e,status:'pending'});
 for(const e of ordered){
  if(e.refuge.kind==='reply'&&e.date){
   const current=map.get(e.refuge.target);
   if(current&&allowedActions(current,e.uid).includes(e.refuge.action)&&e.date>=current.date)
    map.set(current.id,{...current,status:transitions[e.refuge.action],responseBy:e.uid,responseDate:e.date});
  }
 }
 return [...map.values()].reverse();
}
