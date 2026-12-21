export const stages=[
 {at:0,name:'Le jardin des possibles',gift:'rose'},
 {at:3,name:'Le jardin de la tendresse',gift:'lavender'},
 {at:7,name:'Le jardin de la complicité',gift:'pond'},
 {at:14,name:'Le jardin des rêves',gift:'greenhouse'},
 {at:25,name:'Le jardin des amoureux',gift:'pergola'}
];
export const localDay=(d=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
export function progress(growth){const index=stages.findLastIndex(s=>growth>=s.at);return {current:stages[Math.max(0,index)],next:stages[index+1]??null,index:Math.max(0,index)}}
export function bothSunny(weather,date=localDay()){return weather.length===2&&new Set(weather.map(m=>m.uid)).size===2&&weather.every(m=>m.love===0&&m.date&&localDay(m.date)===date)}
export function rewardSun(g,date){const id='sun-'+date;if(g.rewards[id])return false;g.rewards[id]=true;g.growth++;const gift=stages.find(s=>s.at===g.growth)?.gift??(g.growth%5===0?'wildflowers':'rose');g.stock[gift]=(g.stock[gift]||0)+1;return true}
export async function decodeIndividually(docs,decode){const result=await Promise.allSettled(docs.map(decode));return {values:result.filter(r=>r.status==='fulfilled').map(r=>r.value),invalid:result.filter(r=>r.status==='rejected').length}}
export function notificationAllowed(now,start,end){if(!/^\d{2}:\d{2}$/.test(start)||!/^\d{2}:\d{2}$/.test(end)||start===end)return true;return !(start<end?now>=start&&now<end:now>=start||now<end)}
export function recentIncoming(events,uid,seen,baseline,mark){const incoming=events.filter(e=>e.uid!==uid&&e.date&&!seen.has(e.id));for(const e of events)if(e.date)seen.add(e.id);return baseline?incoming.filter(e=>e.date.getTime()>mark):[]}
