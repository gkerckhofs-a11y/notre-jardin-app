const {GoogleAuth}=require('google-auth-library');
const {onRequest,onCall,HttpsError}=require('firebase-functions/v2/https');
const {onMessagePublished}=require('firebase-functions/v2/pubsub');
const {PACKAGE,PRODUCT,status,resolve,sync,isId}=require('./billing.cjs');
const google=new GoogleAuth({scopes:['https://www.googleapis.com/auth/androidpublisher']});
const base='https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'+PACKAGE+'/purchases/';
async function request(path,method='GET'){
 const r=await fetch(base+path,{method,signal:AbortSignal.timeout(15000),headers:{
  Authorization:'Bearer '+await google.getAccessToken(),'Content-Type':'application/json'
 },body:method==='POST'?'{}':undefined});
 if(!r.ok)throw Error('play-'+r.status);
 if(method==='GET')return r.json();
}
const api={
 get:t=>request('subscriptionsv2/tokens/'+encodeURIComponent(t)),
 ack:t=>request('subscriptions/'+PRODUCT+'/tokens/'+encodeURIComponent(t)+':acknowledge','POST')
};
const options={region:'europe-west1',maxInstances:3};
const enabled=()=>/^lovegarden-/.test(process.env.GCLOUD_PROJECT||'')&&process.env.PLAY_ENABLED==='true';
module.exports=db=>({
 gardenPremium:onCall(options,async req=>{
  const a=req.auth;
  if(!enabled()||!a?.token.email_verified||a.token.firebase?.sign_in_provider!=='google.com')throw new HttpsError('permission-denied','disabled');
  try{
   const result=await status(db,a.uid,req.data?.plan);
   const {account,...safe}=result;
   return safe;
  }catch(e){throw new HttpsError('failed-precondition',['busy','subscribed'].includes(e.message)?e.message:'invalid')}
 }),
 playCheckout:onRequest(options,async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(!enabled()||req.method!=='POST'||!req.is('application/json'))return res.sendStatus(403);
  const {ticket,account,token}=req.body||{};
  try{
   if(ticket)return res.json(await resolve(db,ticket));
   if(!isId(account)||!(await db.doc('playAccounts/'+account).get()).exists)return res.sendStatus(403);
   return res.json(await sync(db,api,token,account));
  }catch{return res.sendStatus(400)}
 }),
 playEvents:onMessagePublished({...options,topic:'lovegarden-play',retry:true},async event=>{
  if(!enabled())return;
  const data=event.data.message.json;
  if(data.packageName!==PACKAGE)return;
  const token=data.subscriptionNotification?.purchaseToken||data.voidedPurchaseNotification?.purchaseToken;
  if(!token)return;
  try{await sync(db,api,token)}
  catch(e){if(!['invalid','play-404','play-410'].includes(e.message))throw Error('Retry Google Play verification')}
 })
});
