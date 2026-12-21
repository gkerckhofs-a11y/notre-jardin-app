import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,serverTimestamp,query,orderBy,limit} from 'firebase/firestore';
import fs from 'node:fs/promises';
import {newKey,importKey,seal,open} from '../src/crypto.mjs';
import {attentionEvent} from '../src/attentions.mjs';
const env=await initializeTestEnvironment({projectId:'demo-notre-jardin',firestore:{rules:await fs.readFile('firestore.rules','utf8')}});
const ctx=(id,email,verified=true,provider='google.com')=>env.authenticatedContext(id,{email,email_verified:verified,firebase:{sign_in_provider:provider}}).firestore();
const a=ctx('alice','owner@example.invalid'),b=ctx('bob','partner@example.invalid'),x=ctx('outsider','third@example.com'),un=ctx('unverified','owner@example.invalid',false),pw=ctx('password','owner@example.invalid',true,'password'),anon=env.unauthenticatedContext().firestore();
const data=uid=>({author:uid,iv:'0123456789ABCDEF',cipher:'A'.repeat(44),updatedAt:serverTimestamp()});
let tests=0;async function ok(p){await assertSucceeds(p);tests++} async function no(p){await assertFails(p);tests++}
try{
await no(getDoc(doc(anon,'shared/key')));await no(getDoc(doc(x,'shared/key')));await no(getDoc(doc(un,'shared/key')));await no(getDoc(doc(pw,'shared/key')));await ok(getDoc(doc(a,'shared/key')));
await no(setDoc(doc(x,'shared/key'),data('outsider')));await no(setDoc(doc(a,'events/prekey'),data('alice')));
await no(setDoc(doc(a,'shared/key'),data('bob')));await ok(setDoc(doc(a,'shared/key'),data('alice')));await ok(getDoc(doc(b,'shared/key')));await no(setDoc(doc(b,'shared/key'),data('bob')));await no(deleteDoc(doc(a,'shared/key')));
await no(getDocs(collection(x,'moods')));await ok(setDoc(doc(a,'moods/alice'),data('alice')));await ok(setDoc(doc(b,'moods/bob'),data('bob')));await ok(getDocs(collection(a,'moods')));await no(setDoc(doc(a,'moods/bob'),data('alice')));await no(updateDoc(doc(a,'moods/alice'),{cipher:'A'.repeat(70000),updatedAt:serverTimestamp()}));await no(updateDoc(doc(a,'moods/alice'),{extra:'plaintext',updatedAt:serverTimestamp()}));await no(updateDoc(doc(a,'moods/alice'),{author:'bob',updatedAt:serverTimestamp()}));await no(updateDoc(doc(a,'moods/alice'),{iv:123,updatedAt:serverTimestamp()}));await ok(setDoc(doc(a,'moods/alice'),data('alice')));
await ok(setDoc(doc(a,'events/m1'),data('alice')));await no(setDoc(doc(b,'events/m2'),data('alice')));await ok(getDocs(query(collection(b,'events'),orderBy('updatedAt','desc'),limit(150))));await no(getDocs(collection(x,'events')));await no(updateDoc(doc(a,'events/m1'),{cipher:'B'.repeat(44),updatedAt:serverTimestamp()}));await no(deleteDoc(doc(b,'events/m1')));await ok(deleteDoc(doc(a,'events/m1')));
await ok(setDoc(doc(a,'shared/garden'),data('alice')));await ok(setDoc(doc(b,'shared/garden'),data('bob')));await no(setDoc(doc(x,'shared/garden'),data('outsider')));await no(updateDoc(doc(b,'shared/garden'),{cipher:9,updatedAt:serverTimestamp()}));await no(deleteDoc(doc(a,'shared/garden')));await no(setDoc(doc(a,'users/alice'),{admin:true}));
const attentionKey=await importKey(newKey()), payload=attentionEvent('gratitude','Merci pour ton aide.');
const encrypted={author:'alice',...await seal(attentionKey,'events/attention','alice',payload),updatedAt:serverTimestamp()};
await ok(setDoc(doc(a,'events/attention'),encrypted));
const received=await getDoc(doc(b,'events/attention'));
if(JSON.stringify(await open(attentionKey,'events/attention',received.data()))!==JSON.stringify(payload))throw Error('Attention round-trip failed');
tests++;
await no(getDoc(doc(x,'events/attention')));
await no(deleteDoc(doc(b,'events/attention')));
await ok(deleteDoc(doc(a,'events/attention')));
const device={token:'fictitious-token-'.repeat(3),deviceId:'12345678-1234-1234-1234-123456789abc',start:'22:00',end:'08:00',updatedAt:serverTimestamp()};
await ok(setDoc(doc(a,'pushDevices/alice'),device));
await ok(getDoc(doc(a,'pushDevices/alice')));
await no(getDoc(doc(b,'pushDevices/alice')));
await no(getDocs(collection(a,'pushDevices')));
await no(getDoc(doc(x,'pushDevices/alice')));
await no(setDoc(doc(b,'pushDevices/alice'),device));
await no(setDoc(doc(a,'pushDevices/alice'),{...device,start:'27:00'}));
await no(setDoc(doc(a,'pushDevices/alice'),{...device,plaintext:'private'}));
await no(deleteDoc(doc(b,'pushDevices/alice')));
await ok(deleteDoc(doc(a,'pushDevices/alice')));
console.log('PASS '+tests+' authorization and validation checks');
}finally{await env.cleanup()}
