import {parseRound} from './guide20.mjs';
import {parseAi} from './ai-data.mjs';
import {parseBoudoir} from './boudoir.mjs';
import {parseLibrary} from './library.mjs';
import {parseRefuge} from './refuge.mjs';
export const attentions=Object.freeze({
 love:Object.freeze({emoji:'❤️',label:'Amour',example:'J’ai adoré ce moment avec toi.'}),
 gratitude:Object.freeze({emoji:'🙏',label:'Reconnaissance',example:'Merci d’avoir pris le temps de m’aider.'}),
 desire:Object.freeze({emoji:'🔥',label:'Désir',example:'Waouh, cette tenue te va tellement bien !'}),
 admiration:Object.freeze({emoji:'✨',label:'Admiration',example:'Je suis fier·ère de ce que tu as accompli.'}),
 tenderness:Object.freeze({emoji:'🤗',label:'Tendresse',example:'Ton câlin m’a fait beaucoup de bien.'}),
 complicity:Object.freeze({emoji:'🥰',label:'Complicité',example:'J’ai tellement aimé rire avec toi.'})
});
export function attentionEvent(type,note=''){
 if(typeof type!=='string'||!Object.hasOwn(attentions,type)||typeof note!=='string'||note.length>280)throw Error('Attention invalide');
 return {kind:'attention',type,text:note.trim()};
}
export function safeEvent(v,rooms){
 if(!v||typeof v!=='object')throw Error('Événement invalide');
 if(v.kind==='guideNote'&&Object.hasOwn(rooms,v.room)&&typeof v.text==='string'&&v.text.trim()&&v.text.length<=160)return {kind:v.kind,room:v.room,text:v.text.trim()};
 if(v.kind==='topic'&&v.room==='library'&&typeof v.text==='string'&&v.text.trim()&&v.text.length<=180)return {kind:'topic',room:'library',text:v.text.trim()};
 if(v.kind==='care'&&['exercise','moment','activity'].includes(v.action)&&typeof v.text==='string'&&v.text.length<=180)return {kind:'care',action:v.action,text:v.text};
 if(v.kind==='bloom'&&typeof v.text==='string'&&v.text.length<=4000)return {kind:'bloom',text:v.text};
 if(v.kind==='attention'){
  if(typeof v.text!=='string')throw Error('Attention invalide');
  return attentionEvent(v.type,v.text);
 }
 if(!['message','memory','dream'].includes(v.kind)||typeof v.text!=='string'||v.text.length>4000||v.kind==='message'&&!Object.hasOwn(rooms,v.room))throw Error('Événement invalide');
 const refuge=v.kind==='message'&&v.room==='refuge'?parseRefuge(v.refuge):null;
 const library=v.kind==='message'&&v.room==='library'?parseLibrary(v.library):null;
 const boudoir=v.kind==='message'&&v.room==='boudoir'?parseBoudoir(v.boudoir):null;
 const round=v.kind==='message'?parseRound(v.round):null;
 const ai=v.kind==='message'?parseAi(v.ai):null;
 const thread=v.kind==='message'&&v.room==='library'&&typeof v.thread==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v.thread)?v.thread:'';
 const exercise=v.kind==='message'&&v.room==='refuge'&&typeof v.exercise==='string'&&/^[a-z-]{1,40}$/.test(v.exercise)?v.exercise:'';
 return {kind:v.kind,room:v.room,text:v.text,...(round?{round}:{}),...(thread?{thread}:{}),...(exercise?{exercise}:{}),...(ai?{ai}:{}),...(refuge?{refuge}:{}),...(library?{library}:{}),...(boudoir?{boudoir}:{})};
}
export function receivedAttentions(events,uid){return events.filter(e=>e.kind==='attention'&&e.uid!==uid);}
export function newReceivedAttentions(events,uid,seen,initialized){
 const received=receivedAttentions(events,uid);
 const fresh=initialized?received.filter(e=>e.date&&!seen.has(e.id)):[];
 for(const e of received)if(e.date)seen.add(e.id);
 return fresh;
}
