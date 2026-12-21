'use strict';
const validTime = s => typeof s === 'string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s);
function eligibleDevice(doc, author, now = new Date()) {
  const d=doc.data;
  if(doc.id===author || !d || typeof d.token!=='string' || d.token.length<20 || d.token.length>4096 ||
    !validTime(d.start)||!validTime(d.end)) return false;
  const updated=d.updatedAt?.toDate?.();
  if(!(updated instanceof Date)||!Number.isFinite(+updated)||+updated>+now+60000||+now-+updated>60*86400000) return false;
  const current=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
  return d.start===d.end || !(d.start<d.end?current>=d.start&&current<d.end:current>=d.start||current<d.end);
}
function selectRecipient(docs,author,now){
  // Fail closed on unexpected registry size, duplicate ownership or invalid sender.
  if(typeof author!=='string'||!author||docs.length>2)return null;
  const candidates=docs.filter(d=>eligibleDevice(d,author,now));
  return candidates.length===1 ? candidates[0].data.token : null;
}
function genericMessage(token){
  return {token,data:{kind:'jardin-new'},webpush:{headers:{TTL:'60',Urgency:'normal'}}};
}
module.exports={validTime,eligibleDevice,selectRecipient,genericMessage};
