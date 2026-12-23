import assert from 'node:assert/strict';
import billing from './billing.cjs';
const {sync,status,resolve,PRODUCT,purchase}=billing;
const now=Date.now();
function fixture(account,plan='monthly',state='ACTIVE'){
 return {externalAccountIdentifiers:{obfuscatedExternalAccountId:account},regionCode:'BE',
  subscriptionState:'SUBSCRIPTION_STATE_'+state,acknowledgementState:'ACKNOWLEDGEMENT_STATE_PENDING',
  lineItems:[{productId:PRODUCT,offerDetails:{basePlanId:plan},autoRenewingPlan:{autoRenewEnabled:true},expiryTime:new Date(now+3600000).toISOString()}]};
}
const id='c'.repeat(64);
for(const plan of ['monthly','annual']){
 for(const state of ['ACTIVE','IN_GRACE_PERIOD','CANCELED','PAUSED','ON_HOLD','EXPIRED','PENDING','PENDING_PURCHASE_CANCELED','UNSPECIFIED']){
  const data=fixture(id,plan,state);
  assert.equal(purchase(data,now).active,['ACTIVE','CANCELED','IN_GRACE_PERIOD'].includes(state));
  assert.equal(purchase(data,now+3600000).active,false);
 }
}
for(const alter of [d=>d.regionCode='US',d=>d.lineItems[0].productId='fake',d=>d.lineItems=[],d=>d.externalAccountIdentifiers={},d=>d.lineItems[0].offerDetails.basePlanId='fake']){
 const data=fixture(id);alter(data);assert.throws(()=>purchase(data,now));
}
console.log('PASS LoveGarden purchase states, expiry, country and product checks');
export async function testBilling(db,partner){
 const plans=await Promise.allSettled(['a',partner].map(uid=>status(db,uid,'monthly',now)));
 assert.equal(plans.filter(p=>p.status==='fulfilled').length,1);
 const first=plans[0].status==='fulfilled',payer=first?'a':partner,other=first?partner:'a';
 const {ticket}=plans[first?0:1].value;
 const {account}=await resolve(db,ticket,now);
 await assert.rejects(resolve(db,ticket,now+600000));
 const token='simulated-token',data=fixture(account);
 let acks=0;
 const api={get:async()=>data,ack:async()=>{acks++;data.acknowledgementState='ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'}};
 await assert.rejects(sync(db,api,token,id,now));
 await assert.rejects(sync(db,{get:async()=>{throw Error('offline')}},token,account,now));
 assert.equal((await status(db,other)).active,false);
 await sync(db,api,token,account,now);await sync(db,api,token,account,now);
 assert.equal(acks,1);
 await assert.rejects(resolve(db,ticket,now));
 assert.equal((await status(db,payer)).mine,true);
 assert.equal((await status(db,other)).mine,false);
 assert.equal((await status(db,'x')).active,false);
 await assert.rejects(status(db,other,'annual'));
 assert.equal((await resolve(db,(await status(db,payer,'restore')).ticket)).account,account);
 data.subscriptionState='SUBSCRIPTION_STATE_CANCELED';await sync(db,api,token);
 assert.equal((await status(db,other)).renewing,false);
 assert.equal((await status(db,other,null,now+3600001)).active,false);
 data.subscriptionState='SUBSCRIPTION_STATE_ON_HOLD';await sync(db,api,token);
 assert.equal((await status(db,other)).active,false);
 assert.equal((await status(db,other)).blocked,true);
 await assert.rejects(status(db,other,'annual'));
 const replacement={...fixture(account,'annual'),linkedPurchaseToken:token};
 await sync(db,{get:async()=>replacement,ack:async()=>{}},'new-token',account);
 assert.equal((await status(db,other)).plan,'annual');
 assert.equal((await sync(db,api,token)).active,false);
 console.log('PASS LoveGarden concurrent checkout, verified sharing, retry, restore, hold and replacement');
 return payer;
}
import {display,intent} from './premium.mjs';
assert.throws(()=>intent('invalid#Intent'));
assert(intent(id).includes('package=be.leludificateur.lovegarden;'));
assert(display({active:false}).includes('39,99 €'));
assert(display({active:false}).includes('3,99 €'));
assert(!display({...purchase(fixture(id),now),mine:false}).includes('3,99 €'));
assert(display({...purchase(fixture(id),now),mine:true}).includes('Gérer ou résilier'));
assert(display({...purchase(fixture(id),now),mine:false}).includes('partenaire'));
console.log('PASS LoveGarden buyer and partner screens');
