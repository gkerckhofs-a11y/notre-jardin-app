import {initializeApp} from 'firebase/app';
import {getMessaging,onBackgroundMessage} from 'firebase/messaging/sw';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>cs.length?cs[0].focus():self.clients.openWindow('/')));
});
if(__JARDIN_VAPID_KEY__)try {
  const messaging=getMessaging(initializeApp(__FIREBASE_CONFIG__));
  onBackgroundMessage(messaging,payload=>{
    if(payload.data?.kind!=='jardin-new')return;
    return self.registration.showNotification('Notre Jardin',{body:'Une nouveauté vous attend.',icon:'/icon-192.png',tag:'jardin-new'});
  });
} catch {}
