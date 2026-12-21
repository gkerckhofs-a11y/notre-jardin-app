import assert from 'node:assert/strict';
import {attentions,attentionEvent,safeEvent,receivedAttentions,newReceivedAttentions} from '../src/attentions.mjs';
import {newKey,importKey,seal,open} from '../src/crypto.mjs';
const rooms={refuge:[]};
for(const type of Object.keys(attentions)){
 const event=attentionEvent(type,' Un petit mot ');
 assert.deepEqual(event,{kind:'attention',type,text:'Un petit mot'});
 assert.deepEqual(safeEvent(event,rooms),event);
}
assert.deepEqual(attentionEvent('love'),{kind:'attention',type:'love',text:''});
assert.throws(()=>attentionEvent('fake','Hi'));
assert.throws(()=>attentionEvent('__proto__','Hi'));
assert.throws(()=>attentionEvent('love','x'.repeat(281)));
assert.throws(()=>safeEvent({kind:'attention',type:'love'},rooms));
assert.equal(attentionEvent('desire','x'.repeat(280)).text.length,280);
assert.equal(safeEvent({kind:'message',room:'refuge',text:'bonjour'},rooms).text,'bonjour');
assert.equal(safeEvent({kind:'dream',text:'test'},rooms).kind,'dream');
const old={...attentionEvent('love'),id:'1',uid:'other',date:new Date()};
const sent={...attentionEvent('desire'),id:'2',uid:'me',date:new Date()};
const fresh={...attentionEvent('gratitude'),id:'3',uid:'other',date:new Date()};
assert.deepEqual(receivedAttentions([sent,old],'me'),[old]);
let seen=new Set();
assert.deepEqual(newReceivedAttentions([old,sent],'me',seen,false),[]);
assert.deepEqual(newReceivedAttentions([fresh,old,sent],'me',seen,true),[fresh]);
assert.deepEqual(newReceivedAttentions([fresh,old,sent],'me',seen,true),[]);
const k=await importKey(newKey());
const value=attentionEvent('gratitude','Merci pour ton aide.');
const encrypted={author:'me',...await seal(k,'events/attention','me',value)};
assert.equal(JSON.stringify(encrypted).includes('Merci'),false);
assert.deepEqual(safeEvent(await open(k,'events/attention',encrypted),rooms),value);
await assert.rejects(open(k,'events/attention',{...encrypted,author:'other'}));
console.log('PASS attention types, validation, history, notifications and encrypted payload');

await import("./experience.mjs");
await import("./flows.mjs");

await import("./refuge.mjs");
await import("./push.mjs");
await import("./library.mjs");
await import("./boudoir.mjs");
import './garden17.mjs';
