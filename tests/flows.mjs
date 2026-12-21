import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'jardin-flow-'));
try{
 for(const name of ['crypto.mjs','attentions.mjs','experience.mjs','refuge.mjs','refuge-ui.mjs','library.mjs','library-ui.mjs','boudoir.mjs','boudoir-ui.mjs','ai-ui.mjs','ai-data.mjs','garden17.mjs'])await fs.copyFile(new URL('../src/'+name,import.meta.url),path.join(temp,name));
 let source=await fs.readFile(new URL('../src/main.js',import.meta.url),'utf8');
 source=source.replaceAll(/from 'firebase\/(?:app|auth|firestore|functions)'/g,"from './mock.mjs'").replace('const config=__FIREBASE_CONFIG__;','const config={};').replace('__JARDIN_VAPID_KEY__',"''").replace('__JARDIN_AI_ENABLED__','true');
 source+="\nwindow.audit={state:()=>({stage,page,weather,garden,events,connected}),recovery:()=>recoveryCode,seal:async(p,author,v)=>({author,...await seal(key,p,author,v),updatedAt:((timestamp)=>({toDate:()=>new Date(timestamp)}))(Date.now())}),act:dataset=>document.clickHandler({target:{closest:()=>({dataset})}}),input:(id,value)=>{document.querySelector('#'+id).value=value;document.inputHandler({target:{id,value,checked:value}})}};";
 await fs.writeFile(path.join(temp,'main.mjs'),source);
 await fs.copyFile(new URL('./mock-firebase.mjs',import.meta.url),path.join(temp,'mock.mjs'));
 globalThis.window=globalThis;window.scrollTo=()=>{};
 const nodes=new Map();
 class Node {
  constructor(id){this.id=id;this.value='';this.textContent='';this.classList={add(){},remove(){}};this.style={removeProperty(){}}}
  set innerHTML(v){this.html=v;if(this.id==='#view'){const m=v.match(/<textarea id="memtext"[^>]*>([^<]*)<\/textarea>/);if(nodes.has('#memtext'))nodes.get('#memtext').value=m?.[1]??''}}
  get innerHTML(){return this.html||''}
  setAttribute(name,value){this[name]=value}
 }
 globalThis.document={querySelector:id=>{if(!nodes.has(id))nodes.set(id,new Node(id));return nodes.get(id)},activeElement:null,addEventListener:(type,fn)=>document[type+'Handler']=fn};
 const delay=()=>new Promise(r=>setTimeout(r,70));
 const until=async(predicate,label)=>{const end=Date.now()+2500;while(!predicate()&&Date.now()<end)await delay();assert(predicate(),label)};
 await import(pathToFileURL(path.join(temp,'main.mjs')));await delay();
 const a=window.audit,click=async d=>{await a.act(d);await delay()},view=()=>document.querySelector('#view').innerHTML;
 assert(view().includes('Se connecter avec Google'));
 await click({act:'login'});assert(view().includes('Créer notre clé'));
 await click({act:'createKey'});assert(view().includes('Conservez votre clé'));
 await click({act:'finishKey'});assert.equal(a.state().stage,'ready');const original=a.recovery();assert(original.length===43);assert(view().includes('Notre phrase secrète'));
 await click({go:'weather'});await click({choice:'mood:0'});await click({choice:'love:6'});a.input('note','note fictive');await click({act:'weather'});assert(view().includes('Tempête'));
 await mockPut('moods/bob',await a.seal('moods/bob','bob',{mood:0,love:0,need:5,note:''}));await delay();assert.equal(a.state().garden.growth,0);
 await click({go:'weather'});await click({choice:'love:0'});await click({act:'weather'});await delay();assert.equal(a.state().garden.growth,1);
 await click({go:'attentions'});await click({attention:'gratitude'});a.input('attention-note','Merci fictif');await click({act:'send-attention'});assert(view().includes('Merci fictif'));
 await click({room:'refuge'});a.input('message','Test fictif');await click({room:'library'});await click({room:'refuge'});assert(view().includes('Test fictif'));await click({act:'send'});assert(view().includes('Test fictif'));
 await click({go:'memories'});a.input('memtext','Brouillon fictif');await mockPut('events/remote',await a.seal('events/remote','bob',{kind:'message',room:'refuge',text:'Fictif reçu'}));await delay();assert(view().includes('Brouillon fictif'));
 await mockPut('events/corrupt',{author:'bob',iv:'0123456789ABCDEF',cipher:'A'.repeat(44),updatedAt:{toDate:()=>new Date()}});await delay();assert(view().includes('Certains échanges illisibles'));assert(a.state().events.some(e=>e.text==='Fictif reçu'));
 await mockPut('events/new',await a.seal('events/new','bob',{kind:'message',room:'refuge',text:'Encore un test'}));await delay();assert(a.state().events.some(e=>e.text==='Encore un test'));
 await click({room:'refuge'});await click({refugeTab:'invites'});assert(view().includes('Proposer un moment à deux'));
 await click({refugeType:'pause'});a.input('refuge-note','Pause fictive');await click({act:'refuge-invite'});assert(view().includes('Pause fictive'));assert(a.state().events.some(e=>e.refuge?.type==='pause'));
 const incoming={kind:'message',room:'refuge',text:'Invitation test',refuge:{version:1,kind:'invite',type:'talk',note:'Invitation fictive',at:null}};
 await mockPut('events/remote-invite',await a.seal('events/remote-invite','bob',incoming));await delay();await until(()=>view().includes('Invitation fictive'),'Invitation synchronisée');await click({refugeReply:'accept',target:'remote-invite'});await until(()=>view().includes('Acceptée'),'Invitation acceptée et synchronisée');
 await click({refugeReply:'close',target:'remote-invite'});await until(()=>view().includes('Terminée'),'Invitation clôturée et synchronisée');
 await click({refugeTab:'exercises'});await click({careAction:'exercise'});await until(()=>a.state().events.some(e=>e.kind==='care'),'Participation confirmée');await click({refugeExercise:'reconnect'});assert(view().includes('Vérifier le moment'));await click({act:'refuge-next-step'});assert(view().includes('Reconnaître sa part'));await click({starter:'Je reconnais que…'});assert(view().includes('Je reconnais que…'));assert(view().includes('Nos mots'));
 await click({go:'chat'});assert(view().includes('space-card'));await click({room:'library'});assert(view().includes('Notre arbre des découvertes'));a.input('topic-proposal','Astronomie fictive');await click({act:'topic-propose'});await until(()=>a.state().events.some(e=>e.kind==='topic'),'Thème partagé');const proposal=a.state().events.find(e=>e.kind==='topic');await click({topicOpen:proposal.id});assert(view().includes('Astronomie fictive'));await click({act:'ai-toggle'});
 await click({act:'ai-toggle'});assert(view().includes('Le café culturel'));assert(view().includes('La grande exploration'));await click({aiMode:'explore'});await click({aiTopic:'0'});a.input('ai-consent',true);await click({act:'ai-generate'});assert(view().includes('Séance fictive'));assert.deepEqual(window.lastAiRequest,{room:'library',mode:'explore',topic:'Histoire',question:'',consent:true});await click({aiAnswer:'0:0'});assert(view().includes('Explication fictive'));await click({act:'ai-share'});await until(()=>a.state().events.some(e=>e.ai?.result.title==='Séance fictive'),'Séance IA chiffrée reçue');await click({act:'ai-toggle'});
 
 await click({libraryTopic:'tango'});assert(view().includes('Le tango, un langage à deux'));await click({libraryAnswer:'0'});assert(view().includes('Bien vu'));await click({act:'library-next'});assert(view().includes('2/2'));
 a.input('library-note','Découverte fictive');await click({libraryTopic:'moon'});assert(!view().includes('Découverte fictive'));await click({libraryTopic:'tango'});assert(view().includes('Découverte fictive'));
 await click({act:'library-note'});assert(view().includes('Découverte fictive'));assert(a.state().events.some(e=>e.library?.topic==='tango'));
 await click({libraryTab:'discover'});await click({act:'library-explore'});assert(a.state().garden.learning.tango.includes('alice'));await click({act:'library-explore'});assert.equal(a.state().garden.learning.tango.length,1);
 await click({libraryDiscuss:'tango'});assert(view().includes('Dans une danse à deux'));
 await click({room:'boudoir'});assert(view().includes('Une étincelle à deux'));
 await click({boudoirCategory:'Tendresse'});assert(view().includes('Une danse rien qu’à nous'));await click({boudoirPropose:'danse'});assert(view().includes('Partager une envie'));a.input('boudoir-note','Invitation fictive');await click({act:'boudoir-send'});await until(()=>view().includes('Invitation fictive'),'Boudoir proposition synchronisée');
 const bi={kind:'message',room:'boudoir',text:'Envie fictive',boudoir:{version:1,kind:'invite',challenge:'custom',note:'Envie fictive'}};
 await mockPut('events/boudoir-remote',await a.seal('events/boudoir-remote','bob',bi));await until(()=>view().includes('Envie fictive'),'Boudoir invitation reçue');
 await click({boudoirReply:'decline',target:'boudoir-remote'});await until(()=>a.state().events.some(e=>e.boudoir?.action==='decline'),'Boudoir réponse prudente');
 await click({boudoirTab:'dialogue'});a.input('message','Petit mot fictif');await click({act:'send'});await until(()=>view().includes('Petit mot fictif'),'Boudoir dialogue');
 await click({go:'settings'});assert(view().includes('Nos souvenirs et projets'));a.input('phrase-new','a b cd ef');a.input('phrase-confirm','a b cd ef');await click({act:'phrase-save'});assert(document.querySelector('#phrase-status').textContent.includes('10 à 200'));a.input('phrase-new','marmotte boussole cerisier');a.input('phrase-confirm','marmotte boussole cerisier');await click({act:'phrase-save'});assert(document.querySelector('#phrase-status').textContent.includes('4 mots'));a.input('phrase-new','un an a eu');a.input('phrase-confirm','different');await click({act:'phrase-save'});assert(document.querySelector('#phrase-status').textContent.includes('identiques'));
 a.input('phrase-confirm','un an a eu');await click({act:'phrase-show'});assert.equal(document.querySelector('#phrase-new').type,'text');assert.equal(document.querySelector('#phrase-confirm').type,'text');await click({act:'phrase-show'});assert.equal(document.querySelector('#phrase-new').type,'password');assert.equal(document.querySelector('#phrase-new').value,'un an a eu');const stable=view();await mockPut('events/another',await a.seal('events/another','bob',{kind:'message',room:'refuge',text:'Fictif'}));await delay();assert.equal(view(),stable);assert.equal(document.querySelector('#phrase-new').value,'un an a eu');window.mockTransactionFailure='permission-denied';await click({act:'phrase-save'});assert(document.querySelector('#phrase-status').textContent.includes('refusé'));assert.equal(document.querySelector('#phrase-new').value,'un an a eu');assert.equal(document.querySelector('#phrase-save').disabled,false);await click({act:'phrase-save'});await until(()=>document.querySelector('#phrase-config-status').textContent.includes('Une phrase commune est configurée')&&document.querySelector('#phrase-status').textContent.includes('enregistrée'),'Phrase configurée');assert(document.querySelector('#phrase-status').textContent.includes('enregistrée'));
 await click({act:'lock'});assert.equal(a.state().stage,'locked');assert.equal(a.state().events.length,0);assert.equal(a.recovery(),'');
 assert(view().includes('Afficher la phrase'));document.querySelector('#key').type='password';a.input('key','phrase erronée fictive longue');await click({act:'key-show'});assert.equal(document.querySelector('#key').type,'text');assert.equal(document.querySelector('#key').value,'phrase erronée fictive longue');await click({act:'key-show'});assert.equal(document.querySelector('#key').type,'password');await click({act:'key-show'});await click({act:'unlock-phrase'});assert.equal(a.state().stage,'locked');assert.equal(document.querySelector('#key').type,'password');assert.equal(document.querySelector('#key').value,'');
 a.input('key','un an a eu');await click({act:'unlock-phrase'});await until(()=>a.state().stage==='ready','Ouverture par phrase');assert.equal(a.recovery(),original);await until(()=>a.state().events.some(e=>e.text==='Petit mot fictif'),'Anciens échanges retrouvés');
 await click({go:'settings'});a.input('phrase-new','onze douze treize quatorze quinze seize dixsept dixhuit dixneuf vingt');a.input('phrase-confirm','onze douze treize quatorze quinze seize dixsept dixhuit dixneuf vingt');await click({act:'phrase-save'});await click({act:'lock'});
 a.input('key','un an a eu');await click({act:'unlock-phrase'});assert.equal(a.state().stage,'locked');
 a.input('key','onze douze treize quatorze quinze seize dixsept dixhuit dixneuf vingt');await click({act:'unlock-phrase'});assert.equal(a.state().stage,'ready');assert.equal(a.recovery(),original);
 await click({act:'lock'});a.input('key',original);await click({act:'unlock'});assert.equal(a.state().stage,'ready');await click({act:'lock'});assert.equal(a.recovery(),'');
 console.log('PASS simulated UI flows: unlock, dual mood, garden reward, attentions, per-room drafts, memory draft, corrupted document, lock');
}finally{await fs.rm(temp,{recursive:true,force:true})}
