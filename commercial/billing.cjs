const {randomBytes,createHash}=require('node:crypto');
const PACKAGE='be.leludificateur.lovegarden',PRODUCT='lovegarden_premium';
const plans=['monthly','annual'];
const hash=s=>createHash('sha256').update(s).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const isId=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
function ensure(ok,reason='invalid'){if(!ok)throw Error(reason)}
const paidStates=['ACTIVE','IN_GRACE_PERIOD','CANCELED'];
function purchase(data,now){
 const account=data.externalAccountIdentifiers?.obfuscatedExternalAccountId;
 ensure(isId(account)&&['BE','FR'].includes(data.regionCode));
 const lines=data.lineItems?.filter(x=>x.productId===PRODUCT&&plans.includes(x.offerDetails?.basePlanId)&&x.autoRenewingPlan);
 ensure(lines?.length===1);
 const item=lines[0],until=Date.parse(item.expiryTime);
 const state=data.subscriptionState;
 const active=paidStates.some(v=>state==='SUBSCRIPTION_STATE_'+v)&&until>now;
 const blocked=['SUBSCRIPTION_STATE_ON_HOLD','SUBSCRIPTION_STATE_PAUSED','SUBSCRIPTION_STATE_PENDING'].includes(state);
 return {account,plan:item.offerDetails.basePlanId,until:until||0,active,blocked,
  renewing:item.autoRenewingPlan.autoRenewEnabled===true&&state!=='SUBSCRIPTION_STATE_CANCELED',
  grace:state==='SUBSCRIPTION_STATE_IN_GRACE_PERIOD'};
}
async function status(db,uid,plan,now=Date.now()){
 ensure(!plan||plans.includes(plan)||plan==='restore');
 return db.runTransaction(async tx=>{
  const profile=(await tx.get(db.doc('profiles/'+uid))).data();
  ensure(profile&&['BE','FR'].includes(profile.country));
  const gid=profile.gardenId,g=(await tx.get(db.doc('gardens/'+gid))).data();
  ensure(g&&(g.owner===uid||g.partner===uid));
  let best,own,blocked;
  for(const id of [g.owner,g.partner].filter(Boolean)){
   const buyer=(await tx.get(db.doc('buyers/'+id))).data();
   if(id===uid)own=buyer;
   for(const grant of Object.values(buyer?.grants||{})){
    if(grant.blocked)blocked={...grant,mine:id===uid};
    if(grant.active&&grant.until>now&&(!best||best.until<grant.until))best={...grant,mine:id===uid};
   }
  }
  if(!plan)return best||blocked||{active:false};
  const lock=db.doc('checkoutLocks/'+gid),current=(await tx.get(lock)).data();
  if(plan!=='restore'){
   ensure(!best&&!blocked,'subscribed');
   ensure(!current||current.until<=now||current.uid===uid,'busy');
  }
  const account=own?.account||random(),ticket=random(),until=now+600000;
  if(!own){
   tx.create(db.doc('buyers/'+uid),{account,grants:{}});
   tx.create(db.doc('playAccounts/'+account),{uid});
  }
  const key=hash(ticket);
  if(plan!=='restore')tx.set(lock,{uid,key,until,expireAt:new Date(until)});
  tx.create(db.doc('checkouts/'+key),{uid,account,plan,gid,until,expireAt:new Date(until)});
  return {ticket};
 });
}
async function resolve(db,ticket,now=Date.now()){
 ensure(isId(ticket));
 return db.runTransaction(async tx=>{
  const key=hash(ticket),item=(await tx.get(db.doc('checkouts/'+key))).data();
  ensure(item&&item.until>now);
  const {uid,account,plan,gid}=item;
  ensure((await tx.get(db.doc('profiles/'+uid))).data()?.gardenId===gid);
  if(plan!=='restore'){
   ensure((await tx.get(db.doc('checkoutLocks/'+gid))).data()?.key===key);
   const garden=(await tx.get(db.doc('gardens/'+gid))).data();
   ensure(garden&&[garden.owner,garden.partner].includes(uid));
   for(const id of [garden.owner,garden.partner].filter(Boolean)){
    const buyer=(await tx.get(db.doc('buyers/'+id))).data();
    ensure(!Object.values(buyer?.grants||{}).some(g=>g.blocked||(g.active&&g.until>now)));
   }
  }
  return {account,plan};
 });
}
async function sync(db,api,token,expected,now=Date.now()){
 ensure(typeof token==='string'&&token.length>=8&&token.length<=4096&&token!=='.'&&token!=='..');
 const key=hash(token),record=db.doc('playReceipts/'+key);
 // Never trust a client or notification for entitlement state. Re-read Play on every retry.
 for(let attempt=0;attempt<4;attempt++){
  const before=(await record.get()).data();
  if(before?.replaced)return {active:false};
  const data=await api.get(token);
  const grant=purchase(data,now);
  ensure(expected===undefined||expected===grant.account);
  const result=await db.runTransaction(async tx=>{
   const existing=(await tx.get(record)).data();
   if(existing?.version!==before?.version)return null;
   const owner=(await tx.get(db.doc('playAccounts/'+grant.account))).data();
   ensure(owner&&(!existing||existing.account===grant.account));
   const buyer=db.doc('buyers/'+owner.uid),b=(await tx.get(buyer)).data();
   ensure(b?.account===grant.account);
   const grants={...b.grants};
   const prior=data.linkedPurchaseToken&&hash(data.linkedPurchaseToken);
   if(prior&&prior!==key&&grant.active){
    const ref=db.doc('playReceipts/'+prior),previous=(await tx.get(ref)).data();
    ensure(!previous||previous.account===grant.account);
    tx.set(ref,{account:grant.account,replaced:true,version:random()});delete grants[prior];
   }
   for(const [k,v] of Object.entries(grants))if(!v.blocked&&v.until<=now)delete grants[k];
   if(grant.active||grant.blocked)grants[key]=grant;else delete grants[key];
   tx.update(buyer,{grants});
   tx.set(record,{account:grant.account,version:random()});
   return {active:grant.active};
  });
  if(!result)continue;
  if(result.active&&data.acknowledgementState==='ACKNOWLEDGEMENT_STATE_PENDING')await api.ack(token);
  return result;
 }
 throw Error('retry');
}
module.exports={PACKAGE,PRODUCT,status,resolve,sync,purchase,isId};
