import {blankProfile,profileOf,week,summary,suggestion,roles20,availableRound,roundRequest} from './guide20.mjs';
import {plants,zones,actions as careActions,cleanCare,seeds,metric,plantReason,reconcile} from './garden17.mjs';
import {getFunctions,httpsCallable} from 'firebase/functions';
import {aiPanel,newAiState,requestFor,starterAt,modes as aiModes,topicAt} from './ai-ui.mjs';
import {aiEvent,validAiResult} from './ai-data.mjs';
import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut,browserLocalPersistence,setPersistence} from 'firebase/auth';
import {getFirestore,doc,collection,onSnapshot,getDocFromServer,query,orderBy,limit,runTransaction,setDoc,deleteDoc,serverTimestamp} from 'firebase/firestore';
import {newKey,importKey,seal as encrypt,open as decrypt,validPhrase,wrapRecovery,unwrapRecovery} from './crypto.mjs';
import {attentions,attentionEvent,safeEvent,receivedAttentions} from './attentions.mjs';
import {stages,progress,localDay,bothSunny,rewardSun,decodeIndividually,notificationAllowed,recentIncoming} from './experience.mjs';
import {invitationKinds,exercises,questions,inviteEvent,replyEvent,invitations,allowedActions} from './refuge.mjs';
import {refugeCard,refugeDialogue,refugeInvites,refugeExercises} from './refuge-ui.mjs';
import {topics,topicById,weeklyTopic,cleanLearning,cleanAiLearning,completedCount,markAiExplored,markExplored,discoveryEvent} from './library.mjs';
import {libraryGrowth,libraryDiscover,libraryNotebook} from './library-ui.mjs';
import {challenges,challengeById,desireEvent,desireReply,desireInvitations,desireActions} from './boudoir.mjs';
import {boudoirCard,boudoirChallenges,boudoirInvites} from './boudoir-ui.mjs';
const config=__FIREBASE_CONFIG__;
const vapid=__JARDIN_VAPID_KEY__;
const aiEnabled=__JARDIN_AI_ENABLED__;
const app=initializeApp(config), auth=getAuth(app), db=getFirestore(app);
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const moods=[['☀️','Grand soleil','Heureux, amoureux, épanoui'],['🌤️','Éclaircies','Serein, optimiste'],['☁️','Nuageux','Préoccupé, fatigué'],['🌧️','Pluie','Triste, besoin de tendresse'],['🌫️','Brouillard','Perdu, dans le doute'],['❄️','Gel','Distant, besoin d’espace'],['⛈️','Tempête','En colère, blessé, submergé'],['🌈','Arc-en-ciel','Apaisé, réconcilié']];
const needs=['Un câlin','Un moment ensemble','Être écouté sans conseil','Un peu d’espace','En parler plus tard','Rien de particulier'];
const rooms={refuge:['♨','Le Refuge','Se comprendre'],library:['▤','La Bibliothèque','Grandir ensemble'],boudoir:['♡','Le Boudoir','Entretenir la flamme']};
const items={...plants,rose:['Rosier de la complicité',88],wildflowers:['Fleurs sauvages',90],maple:['Érable du jardin',122],oak:['Chêne des découvertes',140],bench:['Banc des confidences',90],pond:['Bassin des émotions',110],lavender:['Lavande du réconfort',78],pergola:['Tonnelle des amoureux',114],greenhouse:['Serre des projets',125]};
const slots=[[36,25],[64,25],[24,37],[40,36],[60,36],[76,37],[25,54],[38,62],[62,62],[75,54]];
const initial=()=>({placed:{0:'maple',5:'bench',7:'wildflowers'},stock:{rose:1,lavender:1},rewards:{},growth:0,learning:{},aiLearning:{},care:cleanCare()});
const validItem=id=>typeof id==='string'&&Object.hasOwn(items,id);
const validIndex=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
function safeGarden(v){
 if(!v||!v.placed||!v.stock||!v.rewards||!Number.isSafeInteger(v.growth)||v.growth<0)throw Error('Jardin invalide');
 const g={placed:{},stock:{},rewards:{},growth:v.growth,learning:cleanLearning(v.learning),aiLearning:cleanAiLearning(v.aiLearning),care:cleanCare(v.care)};
 for(const [i,id] of Object.entries(v.placed))if(/^(?:[0-9]|[1-4][0-9])$/.test(i)&&validItem(id))g.placed[i]=id;
 for(const [id,n] of Object.entries(v.stock))if(validItem(id)&&Number.isSafeInteger(n)&&n>=0)g.stock[id]=n;
 for(const [id,flag] of Object.entries(v.rewards))if(/^sun-\d{4}-\d{2}-\d{2}$/.test(id)&&flag===true)g.rewards[id]=true;
 return g;
}
function safeMood(v){if(!v||!validIndex(v.mood,moods.length)||!validIndex(v.love,moods.length)||!validIndex(v.need,needs.length)||typeof v.note!=='string'||v.note.length>1500)throw Error('Météo invalide');return {mood:v.mood,love:v.love,need:v.need,note:v.note}}
const pages=[['home','✳','Jardin'],['weather','☀','Météo'],['chat','♡','À deux'],['attentions','♥','Cœurs'],['settings','⚙','Moi']];
const ideas=[['Une danse pour nous deux','Choisissez chacun une chanson et invitez l’autre à danser.'],['L’art de regarder','Choisissez chacun une œuvre d’art. Montrez-la à l’autre et racontez ce qu’elle vous évoque.'],['Le rendez-vous mystère','Préparez chacun une idée de surprise, puis choisissez ensemble un moment pour la vivre.'],['Un petit voyage immobile','Recréez une ambiance de voyage : musique, recette et lumière d’un lieu qui vous fait rêver.']];
let user=null,key=null,stage='loading',page='home',room='refuge',hasCheck=false,generated='',subs=[],generation=0,events=[],weather=[],garden=initial(),picked=null,plot=null,idea=0,selectedMood=null,selectedLove=null,selectedNeed=5,note='',draft='',busy=false,connected=false,notice='',timer,attentionType=null,attentionNote='',seenAttentions=new Set(),attentionBaseline=false;
let historyLimit=150,hasMore=false,eventUnsub=null,eventEpoch=0,latestIncoming=0,memDraft='',roomDrafts={},eventIssue='',moodIssue='',gardenIssue='',weatherServer=false,notifyPrefs={enabled:false,start:'22:00',end:'08:00'};
const newRefugeState=()=>({pane:'dialogue',type:'talk',note:'',time:'',question:0,exercise:'needs',step:0,pending:[],pendingActions:{}});
let refuge=newRefugeState();
const newLibraryState=()=>({pane:'discover',topic:weeklyTopic().id,step:0,answers:{},note:'',drafts:{}});
let library=newLibraryState(),zone=0,roomHome=true,topicDraft='',eventsServer=false,careTimer,careQueued=false,careFingerprint='';
const newGuides=()=>Object.fromEntries(Object.keys(rooms).map(r=>[r,newAiState()]));
let guides=newGuides(),guideOpen=false,guideSessions=new Map();
function selectGuide(shared=false){
 const id=JSON.stringify([room,subject,shared]);
 if(!guideSessions.has(id))guideSessions.set(id,Object.assign(newAiState(shared),{topic:topicEvent(subject)?.text||''}));
 guides[room]=guideSessions.get(id);guides[room].history=false;
}
function appendContext(text){
 const s=guides[room],next=[s.question,text].filter(Boolean).join('\n');
 if(next.length>500)return toast('Raccourcis ta question avant d’ajouter cet extrait.');
 s.question=next;s.review=null;render();$('#ai-question')?.focus?.()
}

const newBoudoirState=()=>({pane:'challenges',category:'Tous',index:0,challenge:'custom',note:'',pending:[],pendingActions:{}});
let boudoir=newBoudoirState(),recoveryCode='',phraseDraft='',phraseConfirm='',phraseConfigured=false,phraseStatus='',phraseSaving=false,phraseVisible=false;
try{const p=JSON.parse(localStorage.getItem('jardin-notifications')||'null');if(p&&typeof p.enabled==='boolean'&&/^\d{2}:\d{2}$/.test(p.start)&&/^\d{2}:\d{2}$/.test(p.end))notifyPrefs=p}catch{}
function pushLocal(){try{return JSON.parse(localStorage.getItem('jardin-push-device')||'null')}catch{return null}}
function pushActive(){const p=pushLocal();return p?.uid===user?.uid&&p?.active===true}
function savePrefs(){try{localStorage.setItem('jardin-notifications',JSON.stringify(notifyPrefs))}catch{}}
const when=d=>d?new Intl.DateTimeFormat('fr-BE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Brussels'}).format(d):'En attente d’envoi';
function showIncoming(){toast('Une nouveauté vous attend dans Notre Jardin.');if(pushActive()||!notifyPrefs.enabled||typeof Notification==='undefined'||Notification.permission!=='granted'||document.visibilityState==='visible')return;const now=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());if(!notificationAllowed(now,notifyPrefs.start,notifyPrefs.end))return;navigator.serviceWorker?.ready.then(r=>r.showNotification('Notre Jardin',{body:'Une nouveauté vous attend.',icon:'icon-192.png',tag:'jardin-new'})).catch(()=>{})}
function historyButton(){return hasMore?'<div class="actions"><button class="secondary" data-act="older">Afficher davantage d’anciens échanges</button></div>':''}
function toast(m){$('#toast').textContent=m;$('#toast').classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('visible'),4500)}
let personal=blankProfile(),prefsDraft='',profileReady=false,roundDraft='',roundTarget='',roundPreview=null,roundBusy=false,roundTopic='',roundError='';
function reset20(){
 personal=blankProfile();prefsDraft='';profileReady=false;roundDraft='';roundTarget='';roundPreview=null;roundBusy=false;roundTopic='';roundError='';
}
async function loadPersonal(){
 const k=key,uid=user.uid,path=prefix+'personal20/'+uid,epoch=generation;
 try{
  const raw=localStorage.getItem(path),value=raw?await open(k,path,JSON.parse(raw)):blankProfile();
  if(epoch!==generation||k!==key)return;
  personal=profileOf(value);prefsDraft=personal.prefs;profileReady=true;renderSynced();if(raw&&Object.keys(value.days||{}).length!==Object.keys(personal.days).length)await savePersonal(personal);
 }catch{if(epoch===generation)toast('Mémoire locale indisponible. Les échanges restent accessibles.')}
}
async function savePersonal(next){
 if(!profileReady)throw Error('Mémoire indisponible');
 const uid=user.uid,k=key,path=prefix+'personal20/'+uid,epoch=generation,clean=profileOf(next);
 const payload={author:uid,...await seal(k,path,uid,clean)};
 if(epoch!==generation||key!==k)return;
 localStorage.setItem(path,JSON.stringify(payload));personal=clean;renderSynced()
}
function tip20(){
 const tip=suggestion(personal);return tip?'<div class="tip20"><span>🌿 '+esc(tip)+'</span><button class="link" data-go="attentions">Écrire un cœur</button></div>':'';
}
function weekText(){
 return Object.entries(profileOf(personal).days).map(([d,[a,b]])=>d.slice(5)+' : '+moods[a][1]+' / '+moods[b][1]).join('\n');
}
function personalPanel(){
 const rows=summary(garden),days=week(),log=weekText();
 return '<details class="panel week20"><summary>Nos sept derniers jours</summary><p class="sub">Du '+days[0].split('-').reverse().join('/')+' au '+days[6].split('-').reverse().join('/')+' · activités créditées au jardin, avec plafonds quotidiens.</p>'+rows.map(([t,n])=>'<div class="stat20"><span>'+t+'</span><strong>'+n+'</strong></div>').join('')+'<p>Quel moment aimerions-nous revivre cette semaine ?</p><button class="secondary" data-act="week-ask">Préparer une question au Jardinier</button></details>'+
 '<section class="panel"><h2>Ma mémoire personnelle</h2><p class="sub">Chiffrée avec la clé du jardin sur cet appareil, pour ce compte. Effacer les données du navigateur la supprime. Aucun envoi automatique à l’IA.</p>'+
 (!profileReady?'<p>Mémoire locale indisponible ou en cours d’ouverture.</p>':'<label for="prefs20">Mes goûts et mes limites</label><textarea id="prefs20" maxlength="180" rows="2" placeholder="J’aime danser, je préfère les petites surprises…">'+esc(prefsDraft)+'</textarea><div class="actions"><button class="primary" data-act="prefs-save">Enregistrer</button><button class="secondary" data-act="prefs-tips">'+(personal.tips?'Désactiver':'Activer')+' l’idée du jour</button></div><h3>Mon évolution météo</h3><p class="sub">Une fois activé, ce suivi garde les deux symboles de ma dernière météo par jour pendant sept jours. Aucun mot personnel.</p><div class="days20">'+days.map(d=>{const pair=personal.days[d];return '<div><small>'+d.slice(-2)+'</small>'+(pair?'<span>'+moods[pair[0]][0]+'</span><span>'+moods[pair[1]][0]+'</span>':'<span>–</span>')+'</div>'}).join('')+'</div><p class="sub">Météo intérieure puis amoureuse. Un tiret indique une journée sans relevé.</p><div class="actions"><button class="secondary" data-act="prefs-track">'+(personal.tracking?'Arrêter et effacer le suivi':'Activer le suivi')+'</button>'+(log?'<button class="secondary" data-act="mood-ask">Préparer une réflexion personnelle</button>':'')+'<button class="link" data-act="prefs-clear">Effacer ma mémoire locale</button></div>')+'</section>';
}
function guideExtras(){
 const st=guides[room];if(st.history||st.review||st.loading)return '';
 if(!st.shared)return personal.prefs?'<button class="link" data-act="prefs-use">Ajouter mes préférences à la question</button>':'';
 return '<details class="panel round20" '+(st.first||st.roundTopic?'open':'')+'><summary>Démarrer un échange à trois</summary><p class="sub">Chacun écrit son point de vue. En invitant l’autre, tu l’autorises pendant 24 h à envoyer vos deux textes à Gemini et à publier la réponse ici. Seul le sujet de la Bibliothèque sert aussi à la recherche Wikipédia. Évitez les noms et détails identifiants.</p><input id="round-topic" aria-label="Sujet du tour" maxlength="90" value="'+esc(st.roundTopic||topicEvent(subject)?.text.slice(0,90)||roles20[room])+'"><textarea id="round-first" aria-label="Ma contribution" maxlength="160" placeholder="Ce que je voudrais partager…">'+esc(st.first||'')+'</textarea><button class="primary" data-act="round-invite">Partager et inviter pour 24 h</button></details>';
}
function roundCard(e){
 const active=availableRound(e,events),own=e.uid===user.uid;
 const current=roundTarget===e.id;
 return '<article class="duo-card"><small>Le Jardinier · tour à trois</small><strong>'+esc(e.round.topic)+'</strong><p>'+esc(e.round.first)+'</p>'+(!active?'<small>Tour clos, expiré ou en attente de synchronisation</small>':own?'<button class="link" data-round-stop="'+esc(e.id)+'">Annuler l’invitation</button>':!current?'<button class="secondary" data-join="'+esc(e.id)+'">Ajouter mon point de vue</button>':roundBusy?'<p role="status">Le Jardinier prépare une réponse…</p>':(roundPreview?'<p>Envoi à Google Gemini'+(room==='library'?' et recherche du sujet sur Wikipédia':'')+'. Vos deux textes et la réponse seront partagés ici. Un envoi déjà parti ne peut pas être rappelé.</p><p class="round-copy">'+esc(roundPreview.question)+'</p><button class="primary" data-round-send="'+esc(e.id)+'">Envoyer et partager la réponse</button><button class="link" data-act="round-edit">Modifier</button>':'<textarea id="round-second" maxlength="160" aria-label="Mon point de vue">'+esc(roundDraft)+'</textarea><button class="primary" data-round-check="'+esc(e.id)+'">Vérifier l’envoi</button>')+'<p role="status">'+esc(roundError)+'</p>')+(active&&!own&&!roundBusy?'<button class="link" data-round-stop="'+esc(e.id)+'">Passer</button>':'')+'</article>';
}
async function runRound(id){
 const e=events.find(x=>x.id===id),epoch=generation;
 if(!aiEnabled||!connected||!eventsServer||roundBusy||!roundPreview||id!==roundTarget||!availableRound(e,events)||e.uid===user.uid||room!==e.room)return toast('Tour indisponible.');
 const data=roundRequest(e,roundDraft);
 if(JSON.stringify(data)!==JSON.stringify(roundPreview))return;
 roundBusy=true;roundError='';render();
 try{
  const current=await getDocFromServer(ref('events/'+id));
  const stopped=await getDocFromServer(ref('events/stop-'+id));if((await getDocFromServer(ref('events/done-'+id))).exists())throw Error();
  if(epoch!==generation||stopped.exists()||!current.exists()||!availableRound(e,events))throw Error();
  const reply=await httpsCallable(getFunctions(app,'europe-west1'),'jardinGuideAI',{timeout:95000})(data);
  if(epoch!==generation)return;
  if(epoch!==generation||!validAiResult(reply.data)||!availableRound(e,events)||(await getDocFromServer(ref('events/stop-'+id))).exists()||epoch!==generation)throw Error();
  const item=aiEvent(e.room,reply.data);item.ai.ask=data.question;
  const output=ref('events/done-'+id),stop=ref('events/stop-'+id);
  await runTransaction(db,async tx=>{
   if((await tx.get(output)).exists()||(await tx.get(stop)).exists()||!(await tx.get(ref('events/'+id))).exists()||epoch!==generation||!availableRound(e,events))throw Error();
   const payload=await envelope(output.path,{...item,round:{v:1,kind:'done',target:id},...(e.thread?{thread:e.thread}:{})});
   if(epoch!==generation)throw Error();tx.set(output,payload);
  });
  if(epoch===generation){roundPreview=null;roundTarget='';roundDraft='';toast('Réponse partagée dans votre conversation.')}
 }catch(err){if(epoch===generation)roundError=err.code?.includes('resource-exhausted')?'Quota atteint. Réessayez demain.':'Tour interrompu ou service indisponible. Vérifiez le fil avant de réessayer.'}
 finally{if(epoch===generation){roundBusy=false;render()}}
}
function lock(){reset20();guideSessions.clear();subject='';menuOpen=false;freshThread=false;generation++;eventEpoch++;eventUnsub?.();eventUnsub=null;subs.forEach(u=>u());subs=[];key=null;recoveryCode='';phraseDraft='';phraseConfirm='';phraseConfigured=false;phraseStatus='';phraseSaving=false;phraseVisible=false;generated='';events=[];weather=[];garden=initial();zone=0;roomHome=true;topicDraft='';eventsServer=false;careFingerprint='';clearTimeout(careTimer);note='';draft='';memDraft='';roomDrafts={};refuge=newRefugeState();library=newLibraryState();guides=newGuides();guideOpen=false;boudoir=newBoudoirState();historyLimit=150;hasMore=false;latestIncoming=0;eventIssue='';moodIssue='';gardenIssue='';weatherServer=false;notice='';attentionType=null;attentionNote='';seenAttentions.clear();attentionBaseline=false;clearTimeout(timer);$('#toast').classList.remove('visible');$('#toast').textContent='';picked=null;plot=null;selectedMood=null;selectedLove=null;selectedNeed=5;connected=false;stage=user?'locked':'signin';render()}
const tenant=typeof __LOVEGARDEN__!=='undefined' && __LOVEGARDEN__ ? window.loveGardenSession : null;
const prefix=tenant?'gardens/'+tenant.gardenId+'/':'';
const scoped=p=>p.startsWith(prefix)?p:prefix+p;
const ref=p=>doc(db,scoped(p));
const seal=(k,p,...args)=>encrypt(k,scoped(p),...args);
const open=(k,p,...args)=>decrypt(k,scoped(p),...args);
async function envelope(p,value,keyArg=key){const author=user.uid;return {author,...await seal(keyArg,p,author,value),updatedAt:serverTimestamp()}}
async function withBusy(fn){if(busy)return;busy=true;try{await fn()}catch(e){let code=e?.code||'';toast(code.includes('permission-denied')?'Accès non autorisé ou données non ouvertes.':code.includes('unavailable')?'Connexion indisponible. Réessaie en ligne.':e.message?.startsWith('La clé')?e.message:'Impossible de terminer cette action. Vérifie la clé et la connexion.')}finally{busy=false}}
function nameOf(uid){return uid===user?.uid?'Moi':'Mon partenaire'}
async function initializeKey(code,create){const epoch=generation,uid=user.uid,k=await importKey(code),check=ref('shared/key');if(create){await runTransaction(db,async tx=>{const s=await tx.get(check);if(s.exists())throw Error('Clé déjà créée');if(epoch!==generation||user?.uid!==uid)throw Error('Session expirée');tx.set(check,await envelope('shared/key',{check:'Notre Jardin — v1'},k))})}else{const s=await getDocFromServer(check);if(!s.exists())throw Error('Pas de clé');const data=await open(k,'shared/key',s.data());if(data.check!=='Notre Jardin — v1')throw Error('Clé invalide')}if(epoch!==generation||user?.uid!==uid)return false;key=k;recoveryCode=code.trim();hasCheck=true;stage='ready';page='home';startSync();render();return true}
function clearGateKey(){const field=$('#key');field.value='';field.type='password';$('#key-show').textContent='Afficher la phrase';$('#key-show').setAttribute('aria-pressed','false')}
async function unlockPhrase(phrase){
 const epoch=generation,uid=user.uid;
 const doc=await getDocFromServer(ref('shared/passphrase'));
 if(!doc.exists())return toast('Aucune phrase secrète définie. Utilise la clé de secours, puis Moi.');
 let code;
 try{code=await unwrapRecovery(phrase,doc.data())}catch{return toast('Phrase secrète incorrecte ou indisponible. Essaie la clé de secours.')}
 if(epoch!==generation||user?.uid!==uid)return;
 await initializeKey(code,false);
}
function phraseFeedback(message){
 phraseStatus=message;
 if(page==='settings'&&stage==='ready')$('#phrase-status').textContent=message;
}
function updatePhraseControls(){
 if(page!=='settings'||stage!=='ready')return;
 $('#phrase-config-status').textContent=phraseConfigured?'Une phrase commune est configurée. Vous pouvez la remplacer sans perdre vos échanges.':'Choisissez une phrase commune pour ouvrir le jardin plus facilement.';
 const button=$('#phrase-save');button.disabled=phraseSaving;button.textContent=phraseSaving?'Enregistrement…':phraseConfigured?'Modifier notre phrase':'Choisir notre phrase';
 for(const id of ['phrase-new','phrase-confirm'])$('#'+id).disabled=phraseSaving;
 $('#phrase-count').textContent=phraseWordCount($('#phrase-new').value)+' / 4 mots minimum';
 $('#phrase-status').textContent=phraseStatus;
}
function renderSynced(){
 // Preserve real mobile input elements, autofill and keyboard during background sync.
 if(stage==='ready'&&!generated&&page==='settings'&&$('#phrase-new')){updatePhraseControls();return}
 render();
}
async function savePhrase(){
 if(phraseSaving)return;
 const phrase=$('#phrase-new').value,confirmation=$('#phrase-confirm').value;
 phraseDraft=phrase;phraseConfirm=confirmation;
 if(!validPhrase(phrase))return phraseFeedback('Choisis une phrase de 10 à 200 caractères, sans espaces aux extrémités.');
 if(phraseWordCount(phrase)<4)return phraseFeedback('Ta phrase doit contenir au moins 4 mots séparés par des espaces.');
 if(phrase.normalize('NFC')!==confirmation.normalize('NFC'))return phraseFeedback('Les deux phrases doivent être identiques.');
 const epoch=generation,uid=user.uid,code=recoveryCode,k=key,r=ref('shared/passphrase');
 if(!code||!k)return phraseFeedback('Ouvre d’abord le jardin avec ta clé de secours.');
 const alive=()=>epoch===generation&&user?.uid===uid&&key===k;
 phraseSaving=true;phraseFeedback('Enregistrement sécurisé en cours…');updatePhraseControls();
 try{
  const before=await getDocFromServer(r),wrapped=await wrapRecovery(code,phrase,uid);
  if(!alive())return;
  await runTransaction(db,async tx=>{
   const current=await tx.get(r);
   if(current.exists()!==before.exists()||(current.exists()&&current.data().cipher!==before.data().cipher))throw Error('phrase-conflict');
   if(!alive())throw Error('Session expirée');
   tx.set(r,{...wrapped,updatedAt:serverTimestamp()});
  });
  if(!alive())return;
  phraseConfigured=true;phraseDraft='';phraseConfirm='';phraseVisible=false;
  if(page==='settings'){ $('#phrase-new').value='';$('#phrase-confirm').value='';$('#phrase-new').type='password';$('#phrase-confirm').type='password';$('#phrase-show').textContent='Afficher les phrases';$('#phrase-show').setAttribute('aria-pressed','false');}
  phraseFeedback('Phrase secrète enregistrée. Partage-la directement avec ton partenaire.');toast('Phrase secrète enregistrée.');
 }catch(e){
  if(alive())phraseFeedback(e.message==='phrase-conflict'?'La phrase a été modifiée sur un autre appareil. Vérifie avec ton partenaire et réessaie.':e.code?.includes('permission-denied')?'Enregistrement refusé par le serveur. Vérifie que ton compte est autorisé.':e.code?.includes('unavailable')?'Connexion indisponible. Réessaie en ligne.':'Enregistrement impossible. Réessaie avec une connexion stable.');
 }finally{if(alive()){phraseSaving=false;updatePhraseControls()}}
}
function phraseWordCount(value){return value.trim().split(/\s+/u).filter(w=>/[\p{L}\p{N}]/u.test(w)).length}
function startEvents(){eventUnsub?.();const epoch=generation,revision=++eventEpoch,k=key;let serial=0;
 const alive=()=>epoch===generation&&revision===eventEpoch&&key===k;
 eventUnsub=onSnapshot(query(collection(db,scoped('events')),orderBy('updatedAt','desc'),limit(historyLimit)),{includeMetadataChanges:true},async snap=>{const seq=++serial;
 const {values,invalid}=await decodeIndividually(snap.docs,async d=>({...safeEvent(await open(k,d.ref.path,d.data()),rooms),id:d.id,uid:d.data().author,date:d.data().updatedAt?.toDate()}));
 if(!alive()||seq!==serial)return;events=values;eventsServer=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;queueCare();const currentInvites=invitations(events);refuge.pending=refuge.pending.filter(id=>{const current=currentInvites.find(i=>i.id===id);if(!current||allowedActions(current,user.uid).includes(refuge.pendingActions[id]))return true;delete refuge.pendingActions[id];return false});const currentDesires=desireInvitations(events);boudoir.pending=boudoir.pending.filter(id=>{const current=currentDesires.find(i=>i.id===id);if(!current||desireActions(current,user.uid).includes(boudoir.pendingActions[id]))return true;delete boudoir.pendingActions[id];return false});hasMore=snap.docs.length===historyLimit;connected=!snap.metadata.fromCache;eventIssue=invalid?'Certains échanges illisibles ont été ignorés. Les autres restent accessibles.':'';notice='';if(!snap.metadata.fromCache){const incoming=recentIncoming(values,user.uid,seenAttentions,attentionBaseline,latestIncoming);latestIncoming=values.reduce((max,e)=>Math.max(max,e.date?.getTime()||0),latestIncoming);attentionBaseline=true;if(incoming.length)showIncoming()}renderSynced();
 },()=>{if(alive()){connected=false;eventIssue='Synchronisation des échanges interrompue.';renderSynced()}})}
function startSync(){const epoch=++generation,k=key;subs.forEach(u=>u());let moodRevision=0,gardenRevision=0;const alive=()=>epoch===generation&&key===k;
 loadPersonal();startEvents();subs=[onSnapshot(ref('shared/passphrase'),s=>{if(alive()){phraseConfigured=s.exists();renderSynced()}},()=>{}),onSnapshot(collection(db,scoped('moods')),{includeMetadataChanges:true},async snap=>{const seq=++moodRevision;const {values,invalid}=await decodeIndividually(snap.docs,async d=>({...safeMood(await open(k,d.ref.path,d.data())),uid:d.id,date:d.data().updatedAt?.toDate()}));if(!alive()||seq!==moodRevision)return;weather=values;weatherServer=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites&&!invalid;moodIssue=invalid?'Une météo illisible a été ignorée.':'';renderSynced();if(weatherServer){maybeSun();queueCare()}},()=>{if(alive()){weatherServer=false;moodIssue='Synchronisation des météos interrompue.';renderSynced()}}),
 onSnapshot(ref('shared/garden17'),async s=>{const seq=++gardenRevision;try{const v=s.exists()?await open(k,s.ref.path,s.data()):null;if(!v){if(alive())queueCare();return;}if(!alive()||seq!==gardenRevision)return;garden=safeGarden(v);gardenIssue='';renderSynced()}catch{if(alive()&&seq===gardenRevision){gardenIssue='Le jardin ne peut pas être lu. Les échanges restent accessibles.';renderSynced()}}},()=>{if(alive()){gardenIssue='Synchronisation du jardin interrompue.';renderSynced()}})]}
async function gardenTx(change){const r=ref('shared/garden17'),epoch=generation,k=key,uid=user.uid;
 const result=await runTransaction(db,async tx=>{const s=await tx.get(r);const legacy=s.exists()?null:await tx.get(ref('shared/garden'));if(epoch!==generation||key!==k||user?.uid!==uid)throw Error('Session expirée');
 const value=s.exists()?safeGarden(await open(k,r.path,s.data())):legacy?.exists()?safeGarden(await open(k,'shared/garden',legacy.data())):initial();
 const changed=change(value);const care=reconcile(value,eventsServer?events:[],weatherServer?weather:[]);
 if(!s.exists()||changed||care.changed){const data=await envelope(r.path,value,k);if(epoch!==generation||key!==k)throw Error('Session expirée');tx.set(r,data);
 if(care.unlocked.length){const e=doc(collection(db,scoped('events')));tx.set(e,await envelope(e.path,{kind:'bloom',text:'Notre jardin accueille '+care.unlocked.map(id=>plants[id][0]).join(', ')},k));}}
 return care.unlocked;});
 if(result?.length&&key===k)toast('🌱 Nouvelle découverte dans notre jardin !');}
function queueCare(){if(!key)return;const fingerprint=JSON.stringify([localDay(),eventsServer?events.filter(e=>e.kind!=='bloom').map(e=>[e.id,e.date?.getTime()]):null,weatherServer?weather.map(e=>[e.uid,e.date?.getTime()]):null]);if(fingerprint===careFingerprint)return;clearTimeout(careTimer);const epoch=generation;careTimer=setTimeout(async()=>{if(!key||epoch!==generation)return;if(careQueued){queueCare();return}careQueued=true;careFingerprint=fingerprint;try{await gardenTx(()=>false)}catch{careFingerprint=''}finally{careQueued=false}},20)}
let checkingSun=false;async function maybeSun(){const date=localDay();if(checkingSun||!key||!weatherServer||!bothSunny(weather,date))return;checkingSun=true;try{await gardenTx(g=>rewardSun(g,date))}catch{}finally{checkingSun=false}}
async function addEvent(value){const r=doc(collection(db,scoped('events')));await setDoc(r,await envelope(r.path,value));return r.id}
function renderGate(){let body=stage==='loading'?'<p>Connexion à Notre Jardin…</p>':stage==='signin'?'<h2>Votre jardin secret</h2><p>Connectez-vous avec votre compte Google autorisé pour retrouver votre jardin.</p><div class="actions"><button class="primary" data-act="login">Se connecter avec Google</button></div>':stage==='checking'?'<p>Vérification de votre accès…</p>':stage==='denied'?'<h2>Accès non ouvert</h2><p>Ce compte n’est pas autorisé, ou les règles de sécurité ne sont pas encore déployées.</p><div class="actions"><button class="secondary" data-act="logout">Changer de compte</button></div>':generated?'<h2>Conservez votre clé à deux</h2><p>Cette clé aléatoire est votre clé de secours. Copiez-la dans un gestionnaire de mots de passe et partagez-la directement avec votre partenaire par un moyen sûr. Ensuite, vous pourrez choisir votre phrase secrète dans Moi.</p><input id="generated" readonly value="'+esc(generated)+'"><div class="actions"><button class="primary" data-act="copyKey">Copier la clé</button><button class="secondary" data-act="finishKey">J’ai conservé la clé</button></div>':hasCheck?'<h2>Ouvrir votre jardin</h2><p>Saisissez votre phrase secrète commune ou votre clé de secours. Si aucune phrase n’a encore été choisie, utilisez la clé de secours.</p><label for="key">Phrase secrète ou clé de secours</label><input id="key" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="400"><button type="button" class="link" id="key-show" data-act="key-show" aria-controls="key" aria-pressed="false">Afficher la phrase</button><div class="actions"><button class="primary" data-act="unlock-phrase">Ouvrir avec la phrase</button><button class="secondary" data-act="unlock">Ouvrir avec la clé de secours</button><button class="secondary" data-act="logout">Se déconnecter</button></div>':'<h2>Votre première clé privée</h2><p>Un seul de vous deux doit créer la clé. Cette clé sera nécessaire aux deux comptes. Ne la communiquez à personne d’autre.</p><div class="actions"><button class="primary" data-act="createKey">Créer notre clé</button><button class="secondary" data-act="refreshKey">Vérifier si la clé existe</button><button class="secondary" data-act="logout">Se déconnecter</button></div>';
$('#side').innerHTML='';$('#bottom').innerHTML='';$('#bottom').style.display='none';$('#view').innerHTML='<div class="hero"><div class="hero-inner"><div><h2>Notre jardin</h2><p>Un espace à nous deux.</p></div></div></div><div class="panel">'+body+'</div>';$('#page-title').textContent='Notre Jardin';}
function nav(){for(let id of ['side','bottom'])$('#'+id).innerHTML=pages.map(([p,i,n])=>'<button data-go="'+p+'" class="'+(p===page||p==='home'&&page==='garden'||p==='settings'&&page==='memories'?'active':'')+'"><span class="ico">'+i+'</span>'+n+'</button>').join('');$('#bottom').style.removeProperty('display')}
function weatherTile(m,n){return '<div class="weather-tile"><span class="big">'+(m?moods[m.mood]?.[0]||'—':'—')+'</span><div><h3>'+n+'</h3><div class="sub">'+(m?esc(moods[m.mood]?.[1])+' · '+esc(needs[m.need])+'<br>♡ '+esc(moods[m.love]?.[1])+' · '+esc(when(m.date)):'Pas encore partagée')+'</div></div></div>'}
function attentionCard(e,removable=false){
 const v=attentions[e.type],own=e.uid===user.uid;
 const when=e.date?new Intl.DateTimeFormat('fr-BE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Brussels'}).format(e.date):'En cours d’envoi';
 return '<article class="attention-card"><span class="attention-emoji" aria-hidden="true">'+v.emoji+'</span><div class="attention-content"><h3>'+v.label+'</h3><p class="sub">'+(own?'Envoyée par moi':'Reçue de mon partenaire')+' · '+esc(when)+'</p>'+(e.text?'<p class="attention-why">'+esc(e.text)+'</p>':'')+'</div>'+(own&&removable?'<button class="link attention-remove" data-delete="'+esc(e.id)+'" aria-label="Retirer cette attention">Retirer</button>':!own?'<button class="link attention-remove" data-act="reply-heart" aria-label="Répondre par un cœur">♡ Répondre</button>':'')+'</article>';
}
function attentionPreview(){
 const last=receivedAttentions(events,user.uid)[0],v=last&&attentions[last.type];
 return '<button class="heart-strip" data-go="attentions"><span aria-hidden="true">'+(v?v.emoji:'♥')+'</span><strong>Petites attentions</strong><small>'+esc(v?v.label:'Envoyer un cœur')+'</small><span aria-hidden="true">›</span></button>';
}
function attentionPage(){
 const current=attentionType?attentions[attentionType]:null;
 const all=events.filter(e=>e.kind==='attention');
 return '<section class="attention-composer panel"><h2>Une petite attention</h2><p class="sub">Un geste qui t’a touché, un compliment ou simplement une pensée pour l’autre.</p><div class="attention-choices" role="group" aria-label="Choisir le sentiment">'+Object.entries(attentions).map(([id,v])=>'<button class="attention-option '+(id===attentionType?'selected':'')+'" data-attention="'+id+'" aria-pressed="'+(id===attentionType)+'"><span aria-hidden="true">'+v.emoji+'</span><strong>'+v.label+'</strong></button>').join('')+'</div><label for="attention-note">Pourquoi ? <span class="sub">(facultatif)</span></label><textarea id="attention-note" maxlength="280" rows="3" placeholder="'+esc(current?.example||'Un petit mot qui vient du cœur…')+'">'+esc(attentionNote)+'</textarea><div class="attention-bottom"><span id="attention-length" class="sub">'+attentionNote.length+'/280</span><button class="primary attention-send" data-act="send-attention" '+(!current?'disabled':'')+'>'+(current?current.emoji:'♥')+' Envoyer cette attention</button></div></section><section class="section"><h2>Nos petites attentions</h2><p class="sub">Envoyées et reçues, les plus récentes d’abord.</p><div class="attention-history">'+(all.length?all.map(e=>attentionCard(e,true)).join(''):'<p class="panel sub">Les attentions que vous échangez apparaîtront ici.</p>')+'</div>'+historyButton()+'</section>';
}
function home(){const pendingRefuge=invitations(events).some(v=>v.status==='pending'&&v.uid!==user.uid&&v.date);return '<div class="hero"><div class="hero-inner"><div><h2>Un jardin à cultiver<br> ensemble.</h2><p>Un jour à la fois, à votre rythme.</p></div></div></div><div class="actions"><button class="primary" data-go="garden">Entrer dans notre jardin</button><button class="secondary" data-go="gardener">Le Jardinier</button></div><div class="section"><div class="section-title"><h2>Nos météos</h2><button class="link" data-go="weather">Partager la mienne</button></div><div class="grid">'+weatherTile(weather.find(m=>m.uid===user.uid),'Moi')+weatherTile(weather.find(m=>m.uid!==user.uid),'Mon partenaire')+'</div></div>'+attentionPreview()+tip20()+'<div class="section"><h2>Nos espaces</h2><div class="grid three" style="margin-top:12px">'+Object.entries(rooms).map(([id,[i,t,s]])=>'<button class="room" data-room="'+id+'"><span class="symbol">'+i+'</span><h3>'+t+'</h3><div class="sub">'+s+(id==='refuge'&&pendingRefuge?' · Nouvelle proposition':'')+'</div></button>').join('')+'</div></div>'}
function choices(kind,m){return '<div class="choices">'+moods.map((v,i)=>'<button class="choice '+(m===i?'selected':'')+'" data-choice="'+kind+':'+i+'" aria-pressed="'+(m===i)+'"><span>'+v[0]+'</span>'+v[1]+'</button>').join('')+'</div><p class="mood-desc">'+(m===null?'Aucune météo choisie.':moods[m][2])+'</p>'}
function weatherPage(){return '<div class="panel"><h2>Ma météo intérieure</h2>'+choices('mood',selectedMood)+'<h2>Ma météo amoureuse</h2>'+choices('love',selectedLove)+'<label for="need">De quoi ai-je besoin ?</label><select id="need">'+needs.map((n,i)=>'<option value="'+i+'" '+(selectedNeed===i?'selected':'')+'>'+n+'</option>').join('')+'</select><label for="note">Un petit mot facultatif</label><textarea id="note" maxlength="1500">'+esc(note)+'</textarea><div class="actions"><button class="primary" data-act="weather">Partager ma météo</button></div></div><div class="panel"><h2>Nos météos récentes</h2>'+weather.map(m=>'<div class="listitem"><span>'+moods[m.mood]?.[0]+'</span><div><h3>'+nameOf(m.uid)+'</h3><p>'+esc(moods[m.mood]?.[1])+' · '+esc(needs[m.need])+'</p><p>♡ '+esc(moods[m.love]?.[1])+' · '+esc(when(m.date))+'</p><p class="sub">'+esc(m.note)+'</p></div></div>').join('')+'</div>'}
function careButton(action){const own=events.some(e=>e.kind==='care'&&e.action===action&&e.uid===user.uid&&e.date&&localDay(e.date)===localDay());return '<div class="panel care-confirm"><p class="sub">Si vous avez réellement partagé ce moment, chacun peut le confirmer, sans obligation.</p><button class="secondary" data-care-action="'+action+'" '+(own?'disabled':'')+'>'+(own?'✓ Ma participation confirmée':careActions[action]+' : je confirme')+'</button></div>'}
function proposedThemes(){return '<section class="panel"><h2>Nos thèmes à explorer</h2><label for="topic-proposal">Un sujet qui nous intrigue</label><input id="topic-proposal" maxlength="180" value="'+esc(topicDraft)+'" placeholder="Ex. Les grandes civilisations, le bonheur…"><div class="actions"><button class="primary" data-act="topic-propose">Proposer à l’autre</button><button class="secondary" data-act="ai-ideas">✦ Demander des idées à l’IA</button></div>'+events.filter(e=>e.kind==='topic').map(e=>'<article class="library-entry"><strong>'+esc(e.text)+'</strong><p class="sub">'+nameOf(e.uid)+' · '+esc(when(e.date))+'</p><button class="secondary" data-thread="'+esc(e.id)+'">Ouvrir le thème</button>'+(e.uid===user.uid?'<button class="link" data-delete="'+esc(e.id)+'">Retirer</button>':'')+'</article>').join('')+'</section>'}
let menuOpen=false,subject='',freshThread=false;
const toolMenu={
 refuge:[['starters','Trouver les mots'],['invites','Proposer un moment'],['exercises','Faire un exercice']],
 library:[['themes','Nos thèmes et propositions'],['discover','Découvertes et quiz'],['notebook','Notre carnet']],
 boudoir:[['invites','Partager une envie'],['challenges','Choisir un défi']]
};
const currentSpace=()=>({refuge,library,boudoir})[room];
const topicEvent=id=>events.find(e=>e.kind==='topic'&&e.id===id);
const draftKey=()=>subject?'topic:'+subject:room;
function changeThread(id=''){
 roomDrafts[draftKey()]=draft;subject=id;draft=roomDrafts[draftKey()]||'';
 menuOpen=false;guideOpen=false;freshThread=true;currentSpace().pane='dialogue';
}
function threadEntry(e,cards){
 const who='<small>'+nameOf(e.uid)+' · '+esc(when(e.date))+'</small>';
 const card=(title,body,controls)=>'<article class="duo-card">'+who+'<strong>'+esc(title)+'</strong>'+body+'<div class="actions">'+controls+'</div></article>';
 if(e.round?.kind==='start')return roundCard(e);
 if(cards.has(e.id))return cards.get(e.id);
 if(e.refuge?.kind==='reply'||e.boudoir?.kind==='reply')return '<div class="duo-update">'+who+' '+esc(e.text)+'</div>';
 if(e.kind==='topic'){
  const n=events.filter(x=>x.thread===e.id).length;
  return card(e.text,'<p class="sub">'+n+' contribution'+(n===1?'':'s')+'</p>','<button class="primary" data-thread="'+esc(e.id)+'">Ouvrir le thème</button><button class="link" data-topic-open="'+esc(e.id)+'">✦ Explorer</button>');
 }
 if(e.thread&&!subject)return card('Thème retiré ou plus ancien','<p>'+esc(e.text)+'</p>',historyButton());
 if(e.ai)return card(e.ai.result.title,(e.ai.ask?'<p>'+esc(e.ai.ask)+'</p>':'')+'<p class="sub">Séance du guide IA</p>','<button class="secondary" data-ai-open="'+esc(e.id)+'">Lire et participer</button>');
 if(e.exercise)return card(e.text,'','<button class="secondary" data-refuge-exercise="'+esc(e.exercise)+'">Ouvrir l’exercice</button>');
 return '<div class="bubble '+(e.uid===user.uid?'me':'')+'">'+who+esc(e.text)+(room==='boudoir'&&!e.boudoir&&e.uid===user.uid?'<button class="link boudoir-remove" data-delete="'+esc(e.id)+'">Retirer</button>':'')+'</div>';
}
function chat(){
 if(roomHome)return '<div class="space-list">'+Object.entries(rooms).map(([id,[i,t,desc]])=>{
  const last=events.find(e=>e.room===id),pending=(id==='refuge'?invitations(events):id==='boudoir'?desireInvitations(events):[]).some(e=>e.status==='pending'&&e.uid!==user.uid);
  return '<button class="space-card" data-room="'+id+'"><img src="plants/'+({refuge:'bench',library:'oak',boudoir:'rose'})[id]+'.webp" alt=""><span><strong>'+t+'</strong><small>'+desc+'</small><small>'+(pending?'Invitation à découvrir':last?.date?esc(when(last.date)):'')+'</small></span><span>›</span></button>'
 }).join('')+'</div>';
 const state=currentSpace(),pane=state.pane,topic=topicEvent(subject);
 const back=guideOpen?'ai-toggle':pane!=='dialogue'?'return-chat':subject?'exit-topic':'rooms-home';
 const bar='<div class="duo-bar"><button class="link" data-act="'+back+'">‹ '+(guideOpen||pane!=='dialogue'?'Retour':subject?'Bibliothèque':'À deux')+'</button><button class="secondary" data-act="ai-toggle" '+(guideOpen?'hidden':'')+'>🌿 Le Jardinier</button></div>';
 if(subject&&!topic)return bar+'<p class="panel">Ce thème a été retiré ou se trouve dans les échanges plus anciens.</p>'+historyButton()+'<button class="secondary" data-act="exit-topic">Revenir à la Bibliothèque</button>';
 if(guideOpen)return bar+aiPanel(room,guides[room],events.filter(e=>e.kind==='guideNote'||(e.thread||'')===subject),user.uid,aiEnabled,garden,guideExtras())+historyButton();
 if(pane!=='dialogue'){
  if(room==='refuge')return bar+(pane==='invites'?refugeInvites(refuge,events,user.uid,hasMore):pane==='exercises'?refugeExercises(refuge)+'<button class="primary" data-act="share-exercise">Proposer cet exercice</button>'+careButton('exercise'):refugeDialogue(refuge));
  if(room==='boudoir')return bar+(pane==='invites'?boudoirInvites(boudoir,events,user.uid,hasMore):boudoirChallenges(boudoir)+careButton('moment'));
  return bar+(pane==='themes'?proposedThemes()+historyButton():pane==='notebook'?libraryNotebook(events,user.uid,hasMore):libraryGrowth(garden)+libraryDiscover(library,garden,user.uid));
 }
 const cards=new Map();
 if(room==='refuge')for(const v of invitations(events))cards.set(v.id,refugeCard(v,refuge,user.uid));
 if(room==='boudoir')for(const v of desireInvitations(events))cards.set(v.id,boudoirCard(v,boudoir,user.uid));
 const list=events.filter(e=>e.room===room&&['message','topic'].includes(e.kind)&&((e.thread||'')===subject||(!subject&&e.thread&&!topicEvent(e.thread)))).reverse();
 const ids=garden.aiLearning?.[subject]||[];
 const heading=topic?'<div class="duo-topic"><strong>'+esc(topic.text)+'</strong><button class="link" data-act="topic-done" '+(ids.includes(user.uid)?'disabled':'')+'>'+(ids.length===2?'✓ Exploré à deux':ids.includes(user.uid)?'✓ J’ai participé':'J’ai exploré ce thème')+'</button></div>':'';
 const menu=menuOpen?'<div class="duo-menu">'+(topic?'<button class="secondary" data-act="topic-debate">Préparer un débat avec le guide</button>':toolMenu[room].map(([id,label])=>'<button class="secondary" data-tool="'+id+'">'+label+'</button>').join(''))+'</div>':'';
 return bar+heading+'<section class="duo-thread"><div class="chat" aria-label="Nos mots">'+historyButton()+(list.length?list.map(e=>threadEntry(e,cards)).join(''):'<p class="duo-empty">'+({refuge:'Comment te sens-tu aujourd’hui ?',library:'De quoi aimerais-tu parler ?',boudoir:'Une envie, un mot tendre ?'})[room]+'<br><small>Avec +, propose quelque chose à deux.</small></p>')+'</div>'+menu+'<div class="chatbox"><button class="secondary" aria-label="Outils de la conversation" aria-expanded="'+menuOpen+'" data-act="tools">'+(menuOpen?'×':'+')+'</button><textarea id="message" rows="1" maxlength="4000" aria-label="Message" placeholder="Écrire un message…">'+esc(draft)+'</textarea><button class="primary" data-act="send" aria-label="Envoyer">➤</button></div></section>';
}
function gardenPage(){const points=seeds(garden),unlocked=zones.filter(z=>points>=z[1]).length;zone=Math.min(zone,unlocked-1);const next=zones[unlocked];const available=Object.entries(garden.stock).filter(([id,n])=>validItem(id)&&n>0);const item=plot===null?null:garden.placed[plot];const journal=Object.entries(garden.care.unlocked).sort((a,b)=>b[1].localeCompare(a[1]));
return '<section class="panel garden-progress"><h2>'+zones[zone][0]+'</h2><strong class="seed-count">🌱 '+points+' graines</strong><p class="sub">'+(next?'Prochain espace : '+next[0]+' · '+next[1]+' graines':'Tous les espaces sont ouverts')+'</p>'+(next?'<progress max="'+next[1]+'" value="'+points+'"></progress>':'')+'<p class="sub">Les attentions, le dialogue, les météos et les moments partagés font pousser le jardin. Rien ne flétrit quand vous prenez une pause.</p></section><div class="zone-tabs">'+zones.map(([n,at],i)=>'<button data-zone="'+i+'" class="secondary '+(zone===i?'selected':'')+'" '+(points<at?'disabled':'')+'>'+(points<at?'🔒 ':'')+n.replace('Le jardin ','')+'</button>').join('')+'</div><div class="garden-scene phase-'+zone+' '+(['sun','sun','cloud','rain','cloud','snow','storm','sun'][weather.find(m=>m.uid===user.uid)?.mood]||'sun')+'"><div class="garden-world"><img class="garden-ground" src="plants/ground.webp" alt="Terrain">'+slots.map(([x,y],j)=>{const i=zone*10+j,id=garden.placed[i];return '<button class="garden-plot '+(id?'occupied':'empty')+(plot===i?' chosen':'')+'" data-plot="'+i+'" style="--px:'+x+'%;--py:'+y+'%;--sprite:'+(id?items[id][1]:62)+';z-index:'+(j+1)+'" aria-label="'+(id?items[id][0]:'Emplacement '+(j+1))+'">'+(id?'<img src="plants/'+id+'.webp" alt="">':'<span class="plot-mark">+</span>')+'</button>'}).join('')+'</div></div><div class="panel"><h3>'+(item?items[item][0]:plot===null?'Choisis un emplacement':'Emplacement libre')+'</h3>'+(item?'<p class="sub">'+plantReason(item)+(garden.care.planted[item]?' · Plantée le '+garden.care.planted[item].date:'')+'</p><label for="plant-memory">Associer un souvenir</label><select id="plant-memory"><option value="">Aucun souvenir</option>'+events.filter(e=>e.kind==='memory').map(e=>'<option value="'+esc(e.id)+'" '+(garden.care.planted[item]?.memory===e.id?'selected':'')+'>'+esc(e.text.slice(0,90))+'</option>').join('')+'</select><button class="secondary" data-act="plant-memory">Associer</button>':'')+'<div class="actions">'+(item?'<button class="secondary" data-act="remove">Ranger dans la collection</button>':plot!==null&&picked?'<button class="primary" data-act="place">Installer '+items[picked][0]+'</button>':'')+'</div></div><section class="section"><h2>À planter</h2><div class="garden-inventory">'+available.map(([id,n])=>'<button class="inventory-item '+(picked===id?'selected':'')+'" data-pick="'+id+'"><img src="plants/'+id+'.webp" alt=""><strong>'+items[id][0]+'</strong><span>× '+n+'</span></button>').join('')+'</div></section><details class="panel"><summary>Notre collection · '+journal.length+' / '+Object.keys(plants).length+' nouvelles espèces</summary><div class="garden-inventory">'+Object.entries(plants).map(([id,p])=>'<div class="inventory-item '+(garden.care.unlocked[id]?'':'plant-locked')+'"><img src="plants/'+id+'.webp" alt=""><strong>'+p[0]+'</strong><small>'+(garden.care.unlocked[id]?'Découverte':Math.min(p[3],metric(garden,p[2]))+' / '+plantReason(id))+'</small></div>').join('')+'</div></details><details class="panel"><summary>Journal des floraisons</summary>'+journal.map(([id,date])=>'<p class="sub">'+date+' · '+items[id][0]+' — '+plantReason(id)+'</p>').join('')+'</details><details class="panel"><summary>Comment poussent les graines ?</summary><p>Météo +1 ; attention personnalisée +2 ; dialogue au Refuge à deux +3 ; deux soleils amoureux +3 ; souvenir +3 ; exercice, découverte ou moment de complicité à deux +5 ; activité ensemble +8. Les petites actions ont des limites quotidiennes pour privilégier la qualité.</p></details>'+attentionPreview()}
function memories(){return '<button class="link" data-go="settings">‹ Retour à Moi</button><div class="panel"><h2>Nos souvenirs et projets</h2><label for="memtext">Une idée ou un souvenir</label><textarea id="memtext" maxlength="2000">'+esc(memDraft)+'</textarea><div class="actions"><button class="primary" data-act="memory">Garder un souvenir</button><button class="secondary" data-act="dream">Ajouter un projet</button></div>'+events.filter(e=>['memory','dream'].includes(e.kind)).map(e=>'<div class="listitem"><span>'+(e.kind==='memory'?'♡':'✦')+'</span><div><p>'+esc(e.text)+'</p><p class="sub">'+nameOf(e.uid)+' · '+esc(when(e.date))+'</p></div>'+(e.uid===user.uid?'<button class="link" data-delete="'+esc(e.id)+'">Retirer</button>':'')+'</div>').join('')+historyButton()+'</div>'}
function gardener(){return tip20()+'<section class="panel"><h2>Parler au Jardinier</h2><div class="jp-chips">'+Object.entries(rooms).map(([id,[i,t,d]])=>'<button class="secondary" data-garden-guide="'+id+'">'+i+' '+d+'</button>').join('')+'</div></section>'+personalPanel()+'<div class="gardener-banner"><h2>Le Jardinier</h2><p>Une petite inspiration, uniquement quand vous en avez envie.</p></div><div class="question"><h2>'+ideas[idea][0]+'</h2><p>'+ideas[idea][1]+'</p><div class="actions"><button class="primary" data-act="nextidea">Autre idée</button><button class="secondary" data-act="keepidea">Garder cette idée</button></div></div><p class="notice">Suggestions locales prédéfinies. Aucune IA ne lit vos échanges.</p>'+careButton('activity')}
function phrasePanel(){return '<div class="panel"><h2>Notre phrase secrète</h2><p class="sub" id="phrase-config-status">'+(phraseConfigured?'Une phrase commune est configurée. Vous pouvez la remplacer sans perdre vos échanges.':'Choisissez une phrase commune pour ouvrir le jardin plus facilement.')+'</p><p>Choisissez au moins 4 mots sans lien entre eux (10 à 200 caractères au total). Conservez toujours la clé de secours originale.</p><label for="phrase-new">Nouvelle phrase secrète</label><input id="phrase-new" type="'+(phraseVisible?'text':'password')+'" maxlength="400" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false"><p id="phrase-count" class="sub">0 / 4 mots minimum</p><button type="button" id="phrase-show" class="link" data-act="phrase-show" aria-controls="phrase-new phrase-confirm" aria-pressed="'+phraseVisible+'">'+(phraseVisible?'Masquer les phrases':'Afficher les phrases')+'</button><label for="phrase-confirm">Confirmer la phrase</label><input id="phrase-confirm" type="'+(phraseVisible?'text':'password')+'" maxlength="400" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false"><div class="actions"><button id="phrase-save" class="primary" data-act="phrase-save">'+(phraseConfigured?'Modifier notre phrase':'Choisir notre phrase')+'</button><button class="secondary" data-act="copy-recovery">Copier ma clé de secours</button></div><p id="phrase-status" class="phrase-status" role="status" aria-live="polite"></p><p class="sub">Ne transmettez pas votre phrase par le chat. Changer la phrase ne révoque pas la clé de secours ni une copie ancienne de la clé chiffrée.</p></div>'}
function settings(){return '<button class="space-card" data-go="memories"><span class="space-icon">♡</span><span><strong>Nos souvenirs et projets</strong><small>Notre histoire à deux</small></span><span>›</span></button><div class="panel"><h2>Votre sécurité</h2><p>Connecté avec le compte '+esc(user.email)+'</p><p class="sub">Les contenus sont chiffrés sur votre appareil. La clé n’est conservée qu’en mémoire. Conservez votre copie dans un gestionnaire de mots de passe : sans la clé de secours ni votre phrase actuelle, aucune récupération des anciens échanges n’est possible.</p><div class="actions"><button class="primary" data-act="lock">Verrouiller</button><button class="secondary" data-act="logout">Se déconnecter</button></div></div>'+phrasePanel()+'<div class="panel"><h2>Installation</h2><p>Dans Chrome, utilisez le menu Installer ou Ajouter à l’écran d’accueil. Sur iPhone, utilisez Safari, Partager, Sur l’écran d’accueil.</p><p class="notice">'+(vapid?'Notifications à distance : un appareil par compte, même lorsque le jardin est fermé (si le téléphone l’autorise).':'Les notifications locales nécessitent que l’application reste ouverte. Les notifications à distance ne sont pas encore activées.')+'</p>'+(vapid?'<div class="actions"><button class="primary" data-act="push-enable">'+(pushActive()?'Actualiser l’appareil et les horaires':'Activer les notifications à distance')+'</button>'+(pushLocal()?.uid===user.uid?'<button class="secondary" data-act="push-disable">Désactiver sur cet appareil</button>':'')+'</div><p class="sub">Après avoir modifié les horaires, actualisez l’appareil. Sur iPhone, installez d’abord l’application sur l’écran d’accueil.</p>':'')+'<div class="actions"><button class="secondary" data-act="notify">'+(notifyPrefs.enabled?'Désactiver les notifications locales':'Activer les notifications locales')+'</button></div><label for="quiet-start">Horaires silencieux : début</label><input id="quiet-start" type="time" value="'+esc(notifyPrefs.start)+'"><label for="quiet-end">Fin</label><input id="quiet-end" type="time" value="'+esc(notifyPrefs.end)+'"><p class="sub">Heure de Belgique. Les notifications ne dévoilent jamais le contenu des échanges.</p></div>'}
function render(){if(stage!=='ready'||generated){renderGate();return}let active=document.activeElement,focusId=active?.id,selection=typeof active?.selectionStart==='number'?active.selectionStart:null;const oldChat=$('.chat'),atEnd=!oldChat||oldChat.scrollHeight-oldChat.scrollTop-oldChat.clientHeight<60;const oldScroll=oldChat?.scrollTop||0;nav();$('#page-title').textContent={home:'Notre Jardin',garden:'Notre jardin vivant',weather:'Notre météo',chat:roomHome?'À deux':rooms[room][1],attentions:'Petites attentions',memories:'Nos souvenirs',settings:'Mon espace',gardener:'Le Jardinier'}[page];$('#view').innerHTML=([notice,eventIssue,moodIssue,gardenIssue].filter(Boolean).map(n=>'<p class="notice">'+esc(n)+'</p>').join(''))+({home,weather:weatherPage,chat,garden:gardenPage,attentions:attentionPage,memories,settings,gardener}[page])();const chatBox=$('.chat');if(chatBox)chatBox.scrollTop=freshThread||atEnd?chatBox.scrollHeight:oldScroll;freshThread=false;if(page==='settings'){ $('#phrase-new').value=phraseDraft;$('#phrase-confirm').value=phraseConfirm;updatePhraseControls(); }if(focusId&&$('#'+focusId)&&['note','message','attention-note','memtext','refuge-note','library-note','boudoir-note','phrase-new','phrase-confirm','ai-topic','ai-question','guide-preview','prefs20','round-topic','round-first','round-second','guide-note','topic-proposal'].includes(focusId)){let f=$('#'+focusId);f.focus();if(selection!==null)f.setSelectionRange(selection,selection)}}
function go(p){if(page==='settings'&&p!=='settings'){phraseDraft='';phraseConfirm='';phraseVisible=false;if(!phraseSaving)phraseStatus=''}if(p==='weather'&&selectedMood===null){const m=weather.find(w=>w.uid===user?.uid);if(m){selectedMood=m.mood;selectedLove=m.love;selectedNeed=m.need;note=m.note}}page=p;render();window.scrollTo(0,0)}
document.addEventListener('input',e=>{if(e.target.id==='prefs20')prefsDraft=e.target.value;if(e.target.id==='round-first')guides[room].first=e.target.value;if(e.target.id==='round-topic')guides[room].roundTopic=e.target.value;if(e.target.id==='round-second')roundDraft=e.target.value;if(e.target.id==='guide-preview'&&guides[room].review)guides[room].review.question=e.target.value;if(e.target.id==='guide-note')guides[room].memory=e.target.value;if(e.target.id==='topic-proposal')topicDraft=e.target.value;if(e.target.id==='ai-topic')guides[room].topic=e.target.value;if(e.target.id==='ai-question')guides[room].question=e.target.value;if(e.target.id==='ai-consent')guides[room].consent=e.target.checked;if(e.target.id==='phrase-new'){phraseDraft=e.target.value;$('#phrase-count').textContent=phraseWordCount(phraseDraft)+' / 4 mots minimum';if(!phraseSaving)phraseFeedback('')}if(e.target.id==='phrase-confirm'){phraseConfirm=e.target.value;if(!phraseSaving)phraseFeedback('')}if(e.target.id==='boudoir-choice'&&(e.target.value==='custom'||challengeById(e.target.value))){boudoir.challenge=e.target.value;render()}if(e.target.id==='boudoir-note')boudoir.note=e.target.value;if(e.target.id==='note')note=e.target.value;if(e.target.id==='library-note'){library.note=e.target.value;library.drafts[library.topic]=library.note;}if(e.target.id==='message'){draft=e.target.value;roomDrafts[draftKey()]=draft}if(e.target.id==='memtext')memDraft=e.target.value;if(e.target.id==='refuge-note')refuge.note=e.target.value;if(e.target.id==='refuge-time')refuge.time=e.target.value;if(e.target.id==='quiet-start'||e.target.id==='quiet-end'){notifyPrefs[e.target.id==='quiet-start'?'start':'end']=e.target.value;savePrefs()}if(e.target.id==='need')selectedNeed=Number(e.target.value);if(e.target.id==='attention-note'){attentionNote=e.target.value;$('#attention-length').textContent=attentionNote.length+'/280'}});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let a=b.dataset.act;
if(a==='login')return withBusy(async()=>{await setPersistence(auth,browserLocalPersistence);await signInWithPopup(auth,new GoogleAuthProvider())});
if(a==='logout')return withBusy(async()=>{if(pushLocal()?.uid===user?.uid){try{await (await import('./push.mjs')).revokePush(app,db,user.uid)}catch{return toast('Réessaie en ligne pour désactiver les notifications avant la déconnexion.')}}lock();await signOut(auth)});
if(a==='refreshKey')return withBusy(async()=>{hasCheck=(await getDocFromServer(ref('shared/key'))).exists();render()});
if(a==='createKey')return withBusy(async()=>{let code=newKey();if(await initializeKey(code,true)){generated=code;render()}});
if(a==='copyKey')return withBusy(async()=>{await navigator.clipboard.writeText(generated);toast('Clé copiée. Conservez-la en lieu sûr.')});
if(a==='finishKey'){generated='';return go('settings')}
if(a==='key-show'&&stage==='locked'&&hasCheck){const field=$('#key'),show=field.type==='password';field.type=show?'text':'password';$('#key-show').textContent=show?'Masquer la phrase':'Afficher la phrase';$('#key-show').setAttribute('aria-pressed',String(show));return;}
if(a==='unlock')return withBusy(async()=>{const code=$('#key').value;clearGateKey();await initializeKey(code,false)});
if(a==='unlock-phrase')return withBusy(async()=>{const phrase=$('#key').value;clearGateKey();await unlockPhrase(phrase)});
if(stage!=='ready'||!key)return;
if(b.dataset.go){if(b.dataset.go==='chat'){roomHome=true;menuOpen=false;guideOpen=false;}return go(b.dataset.go)}
if(b.dataset.room&&Object.hasOwn(rooms,b.dataset.room)){roomDrafts[draftKey()]=draft;if(subject)guides.library=newAiState();room=b.dataset.room;subject='';roomHome=false;draft=roomDrafts[room]||'';changeThread();return go('chat')}
if(b.dataset.tool&&toolMenu[room].some(([id])=>id===b.dataset.tool)){menuOpen=false;currentSpace().pane=b.dataset.tool;return go('chat')}
if(b.dataset.thread&&topicEvent(b.dataset.thread)){changeThread(b.dataset.thread);guides.library=newAiState();guides.library.topic=topicEvent(subject).text;return go('chat')}
if(b.dataset.choice){let [type,i]=b.dataset.choice.split(':');if(type==='mood')selectedMood=Number(i);else selectedLove=Number(i);return render()}
if(b.dataset.attention&&Object.hasOwn(attentions,b.dataset.attention)){attentionType=b.dataset.attention;return render()}
if(b.dataset.boudoirTab&&['challenges','invites','dialogue'].includes(b.dataset.boudoirTab)){boudoir.pane=b.dataset.boudoirTab;return render()}
if(b.dataset.boudoirCategory&&['Tous','Flirt','Tendresse','Surprise'].includes(b.dataset.boudoirCategory)){boudoir.category=b.dataset.boudoirCategory;boudoir.index=0;return render()}
if(b.dataset.boudoirPropose&&challengeById(b.dataset.boudoirPropose)){boudoir.challenge=b.dataset.boudoirPropose;boudoir.pane='invites';return render()}
if(b.dataset.boudoirReply)return withBusy(async()=>{const id=b.dataset.target,action=b.dataset.boudoirReply,current=desireInvitations(events).find(i=>i.id===id);if(!connected||boudoir.pending.includes(id)||!desireActions(current,user.uid).includes(action))return toast('La proposition a changé ou la connexion est indisponible.');const state=boudoir;state.pending.push(id);state.pendingActions[id]=action;render();try{await addEvent(desireReply(id,action));toast('Réponse envoyée.')}catch(e){state.pending=state.pending.filter(x=>x!==id);delete state.pendingActions[id];throw e}finally{render()}});
if(b.dataset.join&&!roundBusy){roundTarget=b.dataset.join;roundDraft='';roundPreview=null;roundError='';render();$('#round-second')?.focus?.();return}
if(b.dataset.roundCheck){const e=events.find(x=>x.id===roundTarget);if(!availableRound(e,events)||!roundDraft.trim())return toast('Écris ton point de vue.');roundPreview=roundRequest(e,roundDraft);return render()}
if(b.dataset.roundSend)return withBusy(()=>runRound(b.dataset.roundSend));
if(b.dataset.roundStop)return withBusy(async()=>{const e=events.find(x=>x.id===b.dataset.roundStop);if(!availableRound(e,events))return;const path='events/stop-'+e.id;await setDoc(ref(path),await envelope(path,{kind:'message',room:e.room,text:'Tour interrompu.',round:{v:1,kind:'stop',target:e.id},...(e.thread?{thread:e.thread}:{})}));roundDraft='';roundPreview=null;roundTarget='';render()});
if(a==='round-edit'){roundPreview=null;return render()}
if(a==='round-invite')return withBusy(async()=>{
 const st=guides[room],topic=$('#round-topic').value.trim(),first=st.first?.trim();
 if(!connected||!st.shared||!first||!topic||topic.length>90||first.length>160)return toast('Précise le sujet et ton point de vue en ligne.');
 const target=room;
 await addEvent({kind:'message',room,text:'Échange avec le Jardinier · '+topic,round:{v:1,kind:'start',topic,first},...(subject?{thread:subject}:{})});
 st.first='';st.roundTopic='';if(room===target&&guides[room]===st){guideOpen=false;currentSpace().pane='dialogue';freshThread=true;render()}
});
if(a==='prefs-save')return withBusy(async()=>{await savePersonal({...personal,prefs:prefsDraft.trim()});toast('Préférences enregistrées sur cet appareil.')});
if(a==='prefs-track')return withBusy(async()=>{if(personal.tracking&&!confirm('Arrêter et supprimer les relevés locaux ?'))return;await savePersonal({...personal,tracking:!personal.tracking,days:{}})});
if(a==='prefs-tips')return withBusy(()=>savePersonal({...personal,tips:!personal.tips}));
if(a==='prefs-clear'&&confirm('Effacer les préférences et relevés locaux de ce compte ?')){localStorage.removeItem(prefix+'personal20/'+user.uid);personal=blankProfile();prefsDraft='';return render()}
if(a==='prefs-use')return appendContext(personal.prefs);
if(a==='week-ask'||a==='mood-ask'){
 roomDrafts[draftKey()]=draft;room='refuge';subject='';draft=roomDrafts[room]||'';changeThread();roomHome=false;selectGuide();guideOpen=true;
 const st=guides[room];if(st.loading)return go('chat');
 const prompt=a==='week-ask'?'Voici notre semaine. Quelle question bienveillante en tirer sans juger notre couple ? '+summary(garden).map(x=>x.join(' ')).join(', '):'Voici mes météos intérieure et amoureuse. Quelles questions me poser, sans diagnostic ?\n'+weekText();
 if(st.question&&!confirm('Remplacer le brouillon de ton Jardinier personnel dans le Refuge ?'))return go('chat');
 st.question=prompt;st.topic='Bilan de la semaine';st.review=null;return go('chat')
}
if(b.dataset.gardenGuide&&Object.hasOwn(rooms,b.dataset.gardenGuide)){roomDrafts[draftKey()]=draft;room=b.dataset.gardenGuide;subject='';draft=roomDrafts[room]||'';changeThread();roomHome=false;selectGuide();guideOpen=true;return go('chat')}
if(b.dataset.guideView){if(b.dataset.guideView==='history')guides[room].history=true;else selectGuide(b.dataset.guideView==='shared');return render()}
if(b.dataset.prompt!==undefined){const t=starterAt(room,Number(b.dataset.prompt));if(t)appendContext(t);return}
if(b.dataset.useNote){const note=events.find(e=>e.id===b.dataset.useNote&&e.room===room&&e.kind==='guideNote');if(note&&guides[room].shared)appendContext(note.text);return}
if(b.dataset.aiMode&&Object.hasOwn(aiModes,b.dataset.aiMode)){guides[room].mode=b.dataset.aiMode;return render()}
if(b.dataset.aiTopic!==undefined){guides[room].topic=topicAt(room,Number(b.dataset.aiTopic));return render()}
if(b.dataset.aiAnswer){const [j,i]=b.dataset.aiAnswer.split(':').map(Number),s=guides[room];if(s.result?.quiz[j]&&i>=0&&i<3&&s.answers[j]===undefined){s.answers[j]=i;render()}return}
if(b.dataset.aiOpen){const e=events.find(x=>x.id===b.dataset.aiOpen&&x.room===room&&(x.thread||'')===subject&&x.ai);if(e){guideOpen=true;selectGuide(true);if(guides[room].loading)return;Object.assign(guides[room],{review:null,lastQuestion:e.ai.ask||'',lastTopic:e.ai.result.title,result:e.ai.result,question:''});guides[room].topic=e.ai.result.title.slice(0,180);guides[room].answers={};guides[room].sharedId=e.id;render()}return}
if(b.dataset.libraryTab&&['discover','notebook','dialogue'].includes(b.dataset.libraryTab)){library.pane=b.dataset.libraryTab;return render()}
if(b.dataset.libraryTopic&&topicById(b.dataset.libraryTopic)){library.topic=b.dataset.libraryTopic;library.note=library.drafts[library.topic]||'';library.step=0;library.answers={};library.pane='discover';return render()}
if(b.dataset.libraryAnswer!==undefined){const t=topicById(library.topic),i=Number(b.dataset.libraryAnswer);if(t&&Number.isInteger(i)&&i>=0&&i<t.quiz[library.step].choices.length&&!Object.hasOwn(library.answers,library.step)){library.answers[library.step]=i;render()}return}
if(b.dataset.libraryDiscuss){const t=topicById(b.dataset.libraryDiscuss);if(!t)return;const next=(draft.trim()?draft.trim()+'\n\n':'')+t.debate;if(next.length>4000)return toast('Ton brouillon est trop long.');draft=next;roomDrafts[draftKey()]=draft;library.pane='dialogue';return render()}
if(b.dataset.refugeTab&&['dialogue','invites','exercises'].includes(b.dataset.refugeTab)){refuge.pane=b.dataset.refugeTab;return render()}
if(b.dataset.refugeType&&Object.hasOwn(invitationKinds,b.dataset.refugeType)){refuge.type=b.dataset.refugeType;return render()}
if(b.dataset.refugeExercise&&exercises.some(e=>e.id===b.dataset.refugeExercise)){refuge.pane='exercises';refuge.exercise=b.dataset.refugeExercise;refuge.step=0;return render()}
if(b.dataset.refugeReply)return withBusy(async()=>{const id=b.dataset.target,action=b.dataset.refugeReply,current=invitations(events).find(i=>i.id===id);if(!connected||refuge.pending.includes(id)||!allowedActions(current,user.uid).includes(action))return toast('Cette proposition a changé ou la connexion est indisponible.');const state=refuge;state.pending.push(id);state.pendingActions[id]=action;render();try{await addEvent(replyEvent(id,action));toast('Réponse envoyée.')}catch(e){state.pending=state.pending.filter(x=>x!==id);delete state.pendingActions[id];throw e}finally{render()}});
if(b.dataset.starter){const next=(draft.trim()?draft.trim()+'\n\n':'')+b.dataset.starter;if(next.length>4000)return toast('Ton brouillon est trop long.');draft=next;roomDrafts[draftKey()]=draft;if(room==='refuge')refuge.pane='dialogue';return render()}
if(b.dataset.zone!==undefined){const i=Number(b.dataset.zone);if(zones[i]&&seeds(garden)>=zones[i][1]){zone=i;plot=null;render()}return}
if(b.dataset.topicOpen){const e=events.find(e=>e.id===b.dataset.topicOpen&&e.kind==='topic');if(e){changeThread(e.id);selectGuide();guides[room].topic=e.text;guideOpen=true;render()}return}
if(b.dataset.careAction&&Object.hasOwn(careActions,b.dataset.careAction))return withBusy(async()=>{const action=b.dataset.careAction;if(!connected||events.some(e=>e.kind==='care'&&e.action===action&&e.uid===user.uid&&e.date&&localDay(e.date)===localDay()))return;await addEvent({kind:'care',action,text:careActions[action]});toast('Participation enregistrée.');});
if(b.dataset.aiPurpose&&['session','ideas','question','activity'].includes(b.dataset.aiPurpose)){guides[room].purpose=b.dataset.aiPurpose;return render()}
if(b.dataset.aiSuggest!==undefined){const st=guides[room],v=st.result?.debate[Number(b.dataset.aiSuggest)];if(v){st.topic=v.slice(0,180);st.question='';st.purpose='session';st.consent=false;render()}return}
if(b.dataset.plot!==undefined){plot=Number(b.dataset.plot);return render()}
if(b.dataset.pick&&validItem(b.dataset.pick)){picked=b.dataset.pick;if(plot!==null&&garden.placed[plot])plot=null;return render()}
if(b.dataset.delete)return withBusy(async()=>{if(confirm('Retirer cet élément du jardin partagé ?'))await deleteDoc(ref('events/'+b.dataset.delete))});
switch(a){
case 'tools':menuOpen=!menuOpen;return render();
case 'return-chat':currentSpace().pane='dialogue';return go('chat');
case 'exit-topic':changeThread();guides.library=newAiState();return go('chat');
case 'topic-done':return withBusy(async()=>{const id=subject,uid=user.uid;if(!topicEvent(id))return;await gardenTx(g=>markAiExplored(g,id,uid));render()});
case 'topic-debate':if(topicEvent(subject)){selectGuide(true);guides.library.review=null;Object.assign(guides.library,{topic:topicEvent(subject).text,mode:'salon',question:'Quelles questions pouvons-nous débattre ensemble ?'});menuOpen=false;guideOpen=true;return go('chat')}return;
case 'share-exercise':return withBusy(async()=>{const ex=exercises.find(x=>x.id===refuge.exercise);if(!ex)return;await addEvent({kind:'message',room:'refuge',exercise:ex.id,text:ex.title});refuge.pane='dialogue';render()});
case 'rooms-home':roomHome=true;guideOpen=false;return render();
case 'topic-propose':return withBusy(async()=>{const text=topicDraft.trim();if(!text||text.length>180||!connected)return toast('Saisis un thème et connecte-toi.');await addEvent({kind:'topic',room:'library',text});if(topicDraft.trim()===text)topicDraft='';library.pane='dialogue';render();toast('Thème partagé.');});
case 'ai-ideas':selectGuide();guides[room].review=null;guides[room].question='Quels thèmes originaux pourrions-nous explorer ensemble ?';guides[room].purpose='ideas';guides[room].topic='Culture générale';guideOpen=true;return render();
case 'ai-follow':{const st=guides[room];if(st.result)appendContext('À propos de « '+st.result.intro.slice(0,170)+' » : ');return;}
case 'review-ai':{const st=guides[room];st.review=requestFor(room,st);if(!st.review)return toast('Écris une question ou choisis une proposition.');return render()}
case 'revise':guides[room].review=null;return render();
case 'clear-guide':{const st=guides[room];if(!st.loading){Object.assign(st,newAiState(st.shared),{topic:topicEvent(subject)?.text||''});render()}return}
case 'use-note':return appendContext(guides[room].memory.trim());
case 'save-note':return withBusy(async()=>{const st=guides[room],text=st.memory.trim();if(!st.shared||!text||text.length>160)return;await addEvent({kind:'guideNote',room,text});if(st.memory.trim()===text)st.memory='';render()});

case 'ai-propose':return withBusy(async()=>{const text=guides[room].topic.trim();if(room!=='library'||!text||text.length>180||!connected)return;await addEvent({kind:'topic',room:'library',text});toast('Thème partagé.');});
case 'plant-memory':return withBusy(async()=>{const id=garden.placed[plot],memory=$('#plant-memory').value;if(!id||memory&&!events.some(e=>e.id===memory&&e.kind==='memory'))return;await gardenTx(g=>{g.care.planted[id]={date:g.care.planted[id]?.date||localDay(),...(memory?{memory}:{})};return true});});

case 'ai-toggle':menuOpen=false;guideOpen=!guideOpen;if(guideOpen)selectGuide();return go('chat');
case 'ai-generate':return (async()=>{const s=guides[room],r=room,epoch=generation;if(!aiEnabled||s.loading||!s.review)return;const data={...s.review,question:s.review.question.trim()};s.review=null;s.loading=true;s.error='';s.consent=false;render();try{const reply=await httpsCallable(getFunctions(app,'europe-west1'),'jardinGuideAI',{timeout:95000})(data);if(epoch!==generation)return;if(!validAiResult(reply.data))throw Error('Séance invalide');if(s.result)s.turns=[...s.turns,{ask:s.lastQuestion,title:s.result.title,answer:s.result.intro}].slice(-10);s.lastQuestion=data.question;s.lastTopic=data.topic;s.question='';s.topic=data.topic;s.resultPurpose=s.purpose;s.result=reply.data;s.answers={};s.sharedId='';}catch(e){if(epoch===generation)s.error=e.code?.includes('resource-exhausted')?'Limite de six demandes atteinte. Revenez demain.':'Le guide est momentanément indisponible ou n’a pas trouvé de sources fiables.'}finally{if(epoch===generation){s.loading=false;render();if(guideOpen&&room===r&&guides[r]===s&&!s.error)$('#guide-result')?.scrollIntoView?.({block:'start'})}}})();
case 'ai-share':return withBusy(async()=>{const s=guides[room],r=room,epoch=generation;if(!s.result||s.sharedId||s.loading)return;const item=aiEvent(r,s.result);if(s.shared&&s.lastQuestion)item.ai.ask=s.lastQuestion;const sharedId=await addEvent({...item,...(subject?{thread:subject}:{})});if(epoch===generation){s.sharedId=sharedId;render();toast('Séance chiffrée et partagée.')}});
case 'ai-explore':return withBusy(async()=>{const id=guides[room].sharedId,uid=user.uid,credit=events.find(e=>e.id===id)?.thread||id;if(room!=='library'||!events.some(e=>e.id===id&&e.ai&&e.room==='library'))return;await gardenTx(g=>markAiExplored(g,credit,uid));toast('Exploration enregistrée.');render()});
case 'ai-discuss':{const s=guides[room];if(!s.result)return;const next=[draft.trim(),s.result.title,...s.result.debate].filter(Boolean).join('\n\n');if(next.length>4000)return toast('Brouillon trop long.');draft=next;roomDrafts[draftKey()]=draft;guideOpen=false;if(room==='library')library.pane='dialogue';if(room==='refuge')refuge.pane='dialogue';if(room==='boudoir')boudoir.pane='dialogue';return render()}
case 'lock':return lock();
case 'phrase-save':return savePhrase();
case 'phrase-show':phraseVisible=!phraseVisible;$('#phrase-new').type=$('#phrase-confirm').type=phraseVisible?'text':'password';$('#phrase-show').textContent=phraseVisible?'Masquer les phrases':'Afficher les phrases';$('#phrase-show').setAttribute('aria-pressed',String(phraseVisible));return;
case 'copy-recovery':return withBusy(async()=>{if(!recoveryCode)return;await navigator.clipboard.writeText(recoveryCode);toast('Clé copiée. Range-la dans ton gestionnaire de mots de passe.')});
case 'boudoir-next':{const list=boudoir.category==='Tous'?challenges:challenges.filter(c=>c.category===boudoir.category);boudoir.index=(boudoir.index+1)%list.length;return render()}
case 'boudoir-discuss':{const text='Qu’est-ce qui te ferait te sentir désiré·e et à l’aise aujourd’hui ?',next=(draft.trim()?draft.trim()+'\n\n':'')+text;if(next.length>4000)return toast('Ton brouillon est trop long.');draft=next;roomDrafts[draftKey()]=draft;boudoir.pane='dialogue';return render()}
case 'boudoir-send':return withBusy(async()=>{if(!connected)return toast('Connecte-toi pour envoyer une proposition.');const state=boudoir;let value;try{value=desireEvent(state.challenge,state.note)}catch{return toast('Écris ton envie ou choisis un défi.')}const note=state.note;await addEvent(value);if(state.note===note)state.note='';state.pane='dialogue';render();toast('Proposition envoyée, sans obligation.')});
case 'library-next':{const t=topicById(library.topic);if(!t||!Object.hasOwn(library.answers,library.step))return;if(library.step+1===t.quiz.length){library.step=0;library.answers={}}else library.step++;return render()}
case 'library-note':return withBusy(async()=>{if(!library.note.trim())return toast('Écris une petite découverte.');const text=library.note,t=library.topic;await addEvent(discoveryEvent(t,text));if(library.drafts[t]===text)library.drafts[t]='';if(library.topic===t&&library.note===text)library.note='';library.pane='notebook';render();toast('Découverte partagée.')});
case 'library-explore':return withBusy(async()=>{if(!connected)return toast('Connecte-toi pour enregistrer ta découverte.');const topic=library.topic,uid=user.uid;await gardenTx(g=>markExplored(g,topic,uid));toast('Exploration enregistrée.');render()});
case 'refuge-next-question':refuge.question=(refuge.question+1)%questions.length;return render();
case 'refuge-prev-step':refuge.step=Math.max(0,refuge.step-1);return render();
case 'refuge-next-step':refuge.step=(refuge.step+1)%(exercises.find(e=>e.id===refuge.exercise)||exercises[0]).steps.length;return render();
case 'refuge-invite':return withBusy(async()=>{if(!connected)return toast('Connecte-toi pour envoyer une proposition.');const state=refuge;let value;try{value=inviteEvent(state.type,state.note,state.time)}catch(e){return toast(e.message)}const note=state.note,time=state.time;await addEvent(value);if(state.note===note)state.note='';if(state.time===time)state.time='';state.pane='dialogue';render();toast('Proposition envoyée. Chacun reste libre de répondre.')});
case 'older':historyLimit+=150;startEvents();return;
case 'reply-heart':attentionType='love';attentionNote='';return go('attentions');
case 'push-enable':return withBusy(async()=>{if(!vapid||typeof Notification==='undefined')return toast('Notifications à distance indisponibles.');if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')return toast('Autorisation non accordée.');try{await (await import('./push.mjs')).registerPush(app,db,user.uid,vapid,notifyPrefs.start,notifyPrefs.end);render();toast('Appareil enregistré. Vérifie la réception avec ton partenaire.')}catch{render();toast('Inscription impossible. Vérifie la connexion et les autorisations du téléphone.')}});
case 'push-disable':return withBusy(async()=>{await (await import('./push.mjs')).revokePush(app,db,user.uid);render();toast('Notifications à distance désactivées sur cet appareil.')});
case 'notify':return withBusy(async()=>{if(typeof Notification==='undefined')return toast('Notifications indisponibles sur cet appareil.');if(notifyPrefs.enabled){notifyPrefs.enabled=false;savePrefs();render();return}const result=await Notification.requestPermission();if(result!=='granted')return toast('Autorisation de notification non accordée.');notifyPrefs.enabled=true;savePrefs();render();toast('Notifications locales activées.')});
case 'weather':return withBusy(async()=>{if(selectedMood===null||selectedLove===null)return toast('Choisis tes deux météos.');const epoch=generation,pair=[selectedMood,selectedLove];let p='moods/'+user.uid;await setDoc(ref(p),await envelope(p,{mood:selectedMood,love:selectedLove,need:selectedNeed,note}));if(epoch!==generation)return;let saved=true;if(personal.tracking)try{await savePersonal({...personal,days:{...personal.days,[localDay()]:pair}})}catch{saved=false}if(epoch!==generation)return;note='';toast(saved?'Météo partagée.':'Météo partagée, suivi local indisponible.');go('home')});
case 'send-attention':return withBusy(async()=>{if(!attentionType)return;let value=attentionEvent(attentionType,attentionNote);await addEvent(value);attentionType=null;attentionNote='';render();toast('Ton attention a été envoyée ♥')});
case 'send':return withBusy(async()=>{if(!draft.trim())return;let text=draft.trim(),sentRoom=room,sentKey=draftKey();await addEvent({kind:'message',room:sentRoom,text,...(subject?{thread:subject}:{})});if((roomDrafts[sentKey]||'').trim()===text)roomDrafts[sentKey]='';if(draftKey()===sentKey&&draft.trim()===text)draft='';render();toast('Message envoyé.')});
case 'place':return withBusy(async()=>{let i=plot,id=picked;await gardenTx(g=>{if(i===null||!Number.isInteger(i)||i<0||i>=zones.length*10||seeds(g)<zones[Math.floor(i/10)][1]||!id||g.placed[i]||!g.stock[id])return false;g.placed[i]=id;g.stock[id]--;g.care.planted[id]??={date:localDay()};return true});picked=null;render()});
case 'remove':return withBusy(async()=>{let i=plot;await gardenTx(g=>{let id=g.placed[i];if(!id)return false;delete g.placed[i];g.stock[id]=(g.stock[id]||0)+1;return true});plot=null;render()});
case 'memory':case 'dream':return withBusy(async()=>{const text=memDraft.trim();if(!text)return;await addEvent({kind:a,text});if(memDraft.trim()===text)memDraft='';render();toast('Enregistré.')});
case 'nextidea':idea=(idea+1)%ideas.length;return render();
case 'keepidea':return withBusy(async()=>{await addEvent({kind:'dream',text:ideas[idea].join(' — ')});toast('Idée ajoutée aux projets.')});
}});
onAuthStateChanged(auth,async u=>{if(tenant && u?.uid!==tenant.uid)return location.reload();user=u;lock();if(!u)return;const epoch=generation;stage='checking';render();try{const check=await getDocFromServer(ref('shared/key'));if(epoch!==generation||user?.uid!==u.uid)return;hasCheck=check.exists();stage='locked';render()}catch{if(epoch===generation){stage='denied';render()}}});
$('#date').textContent=new Intl.DateTimeFormat('fr-BE',{weekday:'long',day:'numeric',month:'long'}).format(new Date());render();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
