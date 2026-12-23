import assert from 'node:assert/strict';
import {membership} from './membership.cjs';
import {newKey,importKey,seal,open} from '../src/crypto.mjs';
const store=new Map();
let next=0;
function ref(path){
 return {path,id:path.split('/').pop(),collection:name=>({doc:id=>ref(path+'/'+name+'/'+id)})};
}
const fake={doc:ref,collection:name=>({doc:()=>ref(name+'/'+String(++next).padStart(20,'0'))}),
 async runTransaction(fn){
  const copy=new Map(store);
  const out=await fn({
   get:async r=>({exists:copy.has(r.path),data:()=>copy.get(r.path)}),
   create(r,v){assert(!copy.has(r.path));copy.set(r.path,v)},
   set:(r,v)=>copy.set(r.path,v),update:(r,v)=>copy.set(r.path,{...copy.get(r.path),...v}),
   delete:r=>copy.delete(r.path)
  });
  store.clear();for(const [k,v] of copy)store.set(k,v);
  return out;
 }};
export function invoke(db,uid,action,args={},now=100000000){
 return membership(db,{uid,token:{email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:100000}},
 {action,country:'BE',adult:true,...args},now);
}
const act=(...args)=>invoke(fake,...args);
await assert.rejects(membership(fake,null,{action:'create'}));
await assert.rejects(act('a','create',{country:'US'}));
await assert.rejects(act('a','create',{adult:false}));
const {gardenId}=await act('a','create');
const id={gardenId};
await assert.rejects(act('a','create'));
await assert.rejects(act('a','invite',id));
store.set('gardens/'+gardenId+'/shared/key',{});
const first=await act('a','invite',id);
await assert.rejects(act('a','join',first));
await assert.rejects(act('b','join',first,186400000));
await act('a','cancel',id);
await assert.rejects(act('b','join',first));
const old=await act('a','invite',id),fresh=await act('a','invite',id);
await assert.rejects(act('b','join',old));
await act('b','join',{...fresh,country:'FR'});
await assert.rejects(act('c','join',fresh));
await assert.rejects(act('b','invite',id));
await assert.rejects(act('a','delete',id,100300001));
await act('a','leave',id);
assert(!store.has('profiles/a'));assert(store.get('gardens/'+gardenId).sealed);
await assert.rejects(act('b','invite',id));
const other=await act('a','create');
assert.notEqual(other.gardenId,gardenId);
await assert.rejects(act('a','leave',id));
assert.equal((await act('b','delete',id)).purge,gardenId);
await assert.rejects(act('b','create'));
const k=await importKey(newKey());
const payload={author:'a',...await seal(k,'gardens/'+gardenId+'/events/e','a',{ok:true})};
await assert.rejects(open(k,'gardens/'+other.gardenId+'/events/e',payload));
console.log('PASS LoveGarden pairing, expiry, rotation, separation, deletion and isolation');
