const {randomBytes,createHash}=require('node:crypto');
const digest=s=>createHash('sha256').update(s).digest('hex');
const check=(condition,reason='invalid')=>{if(!condition)throw new Error(reason)};

async function membership(db,auth,data,now=Date.now()){
 const {uid,token}=auth||{};
 check(uid && token?.email_verified===true && token.firebase?.sign_in_provider==='google.com','identity');
 const {action,country,adult,invite,gardenId}=data||{};
 check(['create','join','invite','cancel','leave','delete'].includes(action));
 if(action==='delete')check(token.auth_time*1000>now-300000,'recent');
 const profile=db.doc('profiles/'+uid),deletion=db.doc('deletions/'+uid);
 return db.runTransaction(async tx=>{
  const pending=(await tx.get(deletion)).data();
  if(pending){check(action==='delete','pending');return pending}
  let billingAccount;
  if(action==='delete'){
   const buyer=db.doc('buyers/'+uid),b=(await tx.get(buyer)).data();
   // Defer writes until all Firestore reads have finished.
   billingAccount=b?.account;
  }
  function forgetBuyer(){
   if(action==='delete'&&billingAccount){
    tx.delete(db.doc('buyers/'+uid));tx.delete(db.doc('playAccounts/'+billingAccount));
   }
  }
  const current=(await tx.get(profile)).data();
  const entering=action==='create'||action==='join';
  if(entering){
   check(!current && adult===true && ['BE','FR'].includes(country));
   if(action==='create'){
    const garden=db.collection('gardens').doc();
    tx.create(garden,{owner:uid,partner:null,sealed:false,plan:'free'});
    tx.create(profile,{gardenId:garden.id,country});
    return {gardenId:garden.id};
   }
   check(typeof invite==='string' && /^[A-Za-z0-9]{20}\.[A-Za-z0-9_-]{43}$/.test(invite));
  }else if(!current && action==='delete'){
   forgetBuyer();tx.create(deletion,{purge:null});return {purge:null};
  }else check(current && current.gardenId===gardenId);
  const gid=entering?invite.split('.')[0]:current.gardenId;
  const garden=db.doc('gardens/'+gid),secret=db.doc('tickets/'+gid);
  const g=(await tx.get(garden)).data();
  check(g);
  if(action==='join'){
   const ticket=(await tx.get(secret)).data();
   check(!g.sealed && g.owner && g.owner!==uid && !g.partner &&
    ticket?.expires>now && ticket.hash===digest(invite));
   tx.update(garden,{partner:uid});
   tx.create(profile,{gardenId:gid,country});tx.delete(secret);
   return {gardenId:gid};
  }
  check(g.owner===uid||g.partner===uid);
  if(action==='invite'||action==='cancel'){
   check(g.owner===uid && !g.partner && !g.sealed);
   if(action==='cancel'){tx.delete(secret);return {}}
   check((await tx.get(garden.collection('shared').doc('key'))).exists,'key');
   const value=gid+'.'+randomBytes(32).toString('base64url');
   tx.set(secret,{hash:digest(value),expires:now+86400000});
   return {invite:value};
  }
  const other=g.owner===uid?g.partner:g.owner;
  forgetBuyer();tx.delete(db.doc('checkoutLocks/'+gid));tx.delete(profile);tx.delete(secret);
  tx.delete(garden.collection('moods').doc(uid));
  const result={purge:other?null:gid};
  if(other)tx.update(garden,{owner:other,partner:null,sealed:true});
  else tx.delete(garden);
  if(action==='delete')tx.create(deletion,result);
  return result;
 });
}
module.exports={membership};
