'use strict';
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {getMessaging}=require('firebase-admin/messaging');
const {onDocumentCreated,onDocumentWritten}=require('firebase-functions/v2/firestore');
const {defineString}=require('firebase-functions/params');
const {selectRecipient,genericMessage}=require('./push-policy.cjs');
initializeApp();
const runtime=defineString('JARDIN_PUSH_RUNTIME');
const options={region:'europe-west1',serviceAccount:runtime,minInstances:0,maxInstances:1,concurrency:1,memory:'256MiB',timeoutSeconds:30,retry:false};
async function notify(author, eventTime){
  // Ignore replayed events, and never log token, ID, or encrypted event contents.
  const age=Date.now()-Date.parse(eventTime);
  if(!Number.isFinite(age)||age>120000||age< -60000)return;
  try {
    const snap=await getFirestore().collection('pushDevices').limit(3).get();
    const token=selectRecipient(snap.docs.map(d=>({id:d.id,data:d.data()})),author,new Date());
    if(token)await getMessaging().send(genericMessage(token));
  } catch {
    // Delivery is best effort. Do not retry or log sensitive FCM errors.
    console.warn('Generic Jardin push delivery failed.');
  }
}
exports.jardinEventPush=onDocumentCreated({...options,document:'events/{eventId}'},async event=>{
  const author=event.data?.get('author');
  if(typeof author==='string')await notify(author,event.time);
});
exports.jardinMoodPush=onDocumentWritten({...options,document:'moods/{uid}'},async event=>{
  const after=event.data?.after;
  if(after?.exists&&after.get('author')===event.params.uid)await notify(event.params.uid,event.time);
});
