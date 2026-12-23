const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {membership}=require('./membership.cjs');
const db=getFirestore(initializeApp());
exports.coupleAccess=onCall({region:'europe-west1',maxInstances:3},async req=>{
 if(!/^lovegarden-/.test(process.env.GCLOUD_PROJECT||''))throw new HttpsError('failed-precondition','project');
 let result;
 try{result=await membership(db,req.auth,req.data)}
 catch(e){
  const reason=['identity','recent','key','pending'].includes(e.message)?e.message:'invalid';
  throw new HttpsError('permission-denied',reason);
 }
 if(result.purge)await db.recursiveDelete(db.doc('gardens/'+result.purge));
 if(req.data.action==='delete'){
  // Keep the tombstone until previously issued ID tokens expire.
  await getAuth().deleteUser(req.auth.uid);
  await db.doc('deletions/'+req.auth.uid).update({purge:null,expireAt:new Date(Date.now()+86400000)});
 }
 return result.invite?{invite:result.invite}:{};
});
Object.assign(exports,require('./play.cjs')(db));
