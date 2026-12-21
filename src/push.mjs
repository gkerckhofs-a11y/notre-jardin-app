import {getMessaging,getToken,deleteToken,isSupported} from 'firebase/messaging';
import {doc,setDoc,runTransaction,serverTimestamp} from 'firebase/firestore';
const KEY='jardin-push-device';
const validTime=s=>typeof s==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s);
export function localRegistration(){
  try {const d=JSON.parse(localStorage.getItem(KEY)||'null'); return d&&typeof d.uid==='string'&&typeof d.id==='string'?d:null} catch{return null}
}
export async function registerPush(app,db,uid,vapid,start,end){
  if(!validTime(start)||!validTime(end))throw Error('Horaires invalides');
  if(!vapid||!await isSupported())throw Error('Push indisponible');
  const registration=await navigator.serviceWorker.ready;
  const messaging=getMessaging(app);
  const token=await getToken(messaging,{vapidKey:vapid,serviceWorkerRegistration:registration});
  if(!token)throw Error('Aucun jeton');
  const previous=localRegistration();
  const id=previous?.id??crypto.randomUUID();
  // Persist the device identifier before the write so a failed registration remains revocable.
  localStorage.setItem(KEY,JSON.stringify({uid,id,active:false}));
  await setDoc(doc(db,'pushDevices',uid),{token,deviceId:id,start,end,updatedAt:serverTimestamp()});
  localStorage.setItem(KEY,JSON.stringify({uid,id,active:true}));
}
export async function revokePush(app,db,uid){
  const local=localRegistration();
  if(local?.uid!==uid)return;
  const r=doc(db,'pushDevices',uid);
  await runTransaction(db,async tx=>{
    const snap=await tx.get(r);
    if(snap.exists()&&snap.data().deviceId===local.id)tx.delete(r);
  });
  // The server registry is already revoked even if browser unsubscribe fails.
  try {if(await isSupported())await deleteToken(getMessaging(app))}catch{}
  localStorage.removeItem(KEY);
}
