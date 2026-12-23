import {display,intent,manage} from './premium.mjs';
import {initializeApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,reauthenticateWithPopup,signOut} from 'firebase/auth';
import {getFirestore,doc,onSnapshot,getDocFromServer} from 'firebase/firestore';
import {getFunctions,httpsCallable} from 'firebase/functions';
const app=initializeApp(__FIREBASE_CONFIG__),auth=getAuth(app),db=getFirestore(app);
const call=httpsCallable(getFunctions(app,'europe-west1'),'coupleAccess');
const $=s=>document.querySelector(s),view=$('#view'),panel=$('#account'),menu=$('#couple');
const provider=new GoogleAuthProvider();
const invite=new URLSearchParams(location.hash.slice(1)).get('invite');
if(invite)history.replaceState(null,'',location.pathname);
let user,gardenId,busy=false,link='';
const button=(id,label,style='secondary')=>'<button class="'+style+'" data-lg="'+id+'">'+label+'</button>';
const enabled=__PLAY_ENABLED__;
const premium=httpsCallable(getFunctions(app,'europe-west1'),'gardenPremium');
const offers=enabled?'<p>Gratuit ou Premium pour deux · 3,99 €/mois ou 39,99 €/an.</p>':'<details class="panel"><summary>Gratuit et Premium</summary><p>La bêta est gratuite. Premium est prévu à 3,99 € par mois ou 39,99 € par an pour le couple. Aucun paiement pendant la bêta.</p></details>';
function page(title,body){
 view.innerHTML='<section class="hero"><div class="hero-inner"><div><small>LE LUDIFICATEUR</small><h2>'+title+'</h2><p>Un espace à nous deux.</p></div></div></section><section class="panel">'+body+'<p role="status" id="notice"></p></section>'+offers;
}
function failure(e){
 const msg=({key:'Crée ta clé de secours avant d’inviter ton partenaire.',recent:'Reconnecte-toi pour supprimer ton compte.',pending:'Relance la suppression pour la terminer.',invalid:'Action refusée. Vérifie ton compte ou demande une nouvelle invitation.'})[e.message]||'Opération interrompue. Vérifie ta connexion et réessaie.';
 const target=panel.open?panel.querySelector('[role=status]'):$('#notice');
 if(target)target.textContent=msg;else alert(msg);
}
function welcome(){
 page(invite?'Rejoindre le jardin':'Planter à deux',
 '<p>Choisis ton pays de résidence.</p><select aria-label="Pays" id="country"><option value="">Pays</option><option value="BE">Belgique</option><option value="FR">France</option></select><p><label><input id="adult" style="width:auto" type="checkbox"> J’ai au moins 18 ans.</label></p>'+
 (invite?'<p>Accepte seulement si tu connais la personne qui t’a envoyé le lien. Demande-lui la phrase commune séparément.</p>':'<p>Tu as reçu une invitation ? Ouvre son lien sur ce téléphone au lieu de créer un second jardin.</p>')+
 '<div class="actions">'+(invite?button('join','Accepter l’invitation','primary')+button('reset','Ignorer'):button('create','Créer notre jardin','primary'))+button('logout','Changer de compte')+(enabled?'<a href="'+manage+'" rel="noopener" target="_blank">Gérer mon abonnement</a>':'')+button('delete','Supprimer mon compte')+'</div>');
}
async function refresh(){
 const area=$('#premium');
 if(!enabled||!area)return;
 try{
  const result=(await premium({})).data;
  area.innerHTML=display(result);
 }catch{area.innerHTML='<p>Abonnement indisponible.</p>'+button('refresh','Réessayer')}
}
window.addEventListener('focus',()=>{if(panel.open)refresh()});
document.addEventListener('visibilitychange',()=>{if(panel.open&&!document.hidden)refresh()});
async function account(){
 const g=(await getDocFromServer(doc(db,'gardens',gardenId))).data();
 panel.innerHTML='<h2>Mon couple</h2>'+
 (g.sealed?'<p>Jardin fermé aux invitations après une séparation. Pour recommencer, quitte ce jardin.</p>':g.partner?'<p>Deux comptes associés</p>':
 '<p>Après avoir créé ta clé, envoie un lien privé. Il expire dans 24 h et ne fonctionne qu’une fois. Transmets la phrase commune séparément.</p><div class="actions">'+button('invite','Nouveau lien','primary')+button('cancel','Révoquer le lien')+'</div><div id="sharing"></div>')+
 '<p role="status"></p>'+(enabled?'<section id="premium">Vérification de l’abonnement…</section>':offers)+'<div class="actions">'+button('leave','Quitter le jardin')+button('delete','Supprimer mon compte')+button('close','Fermer')+'</div>';
 panel.showModal();await refresh();
}
menu.onclick=()=>account().catch(failure);
panel.onclose=()=>{link='';panel.innerHTML=''};
document.addEventListener('click',async e=>{
 const action=e.target.closest('[data-lg]')?.dataset.lg;
 if(!action||busy)return;
 busy=true;
 try{
  if(enabled&&action==='refresh')return await refresh();
  if(enabled&&['monthly','annual','restore'].includes(action)){
   const box=$('#checkout');
   box.textContent='Préparation de Google Play…';
   try{
    const response=await premium({plan:action});
    const a=document.createElement('a');a.href=intent(response.data.ticket);
    a.className='primary';a.textContent='Ouvrir LoveGarden sur Android';
    box.replaceChildren(a,document.createElement('br'),'Application Android requise. Lien valable 10 minutes.');
   }catch(e){
    box.textContent=e.message==='busy'?'Ton partenaire a déjà lancé un achat. Réessaie dans dix minutes.':e.message==='subscribed'?'Premium déjà actif. Actualise ton accès.':'Achat indisponible. Réessaie plus tard.';
   }
   return;
  }
  if(action==='login')return await signInWithPopup(auth,provider);
  if(action==='logout')return await signOut(auth);
  if(action==='close')return panel.close();
  if(action==='reset')return location.reload();
  if(action==='share')return await navigator.share({title:'LoveGarden',url:link});
  if(action==='copy'){await navigator.clipboard.writeText(link);panel.querySelector('[role=status]').textContent='Lien copié.';return}
  if(action==='invite'||action==='cancel'){
   const response=await call({action,gardenId});
   link=action==='invite'?location.origin+'/#invite='+response.data.invite:'';
   $('#sharing').innerHTML=link?'<div class="actions">'+(navigator.share?button('share','Partager …'):'')+button('copy','Copier le lien')+'</div>':'';
   panel.querySelector('[role=status]').textContent=link?'Lien créé. Les liens précédents sont annulés.':'Lien révoqué.';return;
  }
  if(action==='create'||action==='join'){
   if(!$('#adult').checked||!$('#country').value){$('#notice').textContent='Choisis ton pays et confirme ta majorité.';return}
   await call({action,invite,country:$('#country').value,adult:true});return location.reload();
  }
  if(action==='leave'||action==='delete'){
   if(enabled&&!confirm('Quitter le jardin ou supprimer ton compte ne résilie pas un abonnement Google Play. Si tu paies, pense à le gérer dans Google Play. Continuer ?'))return;
   if(!confirm((action==='leave'?'Quitter définitivement le jardin ?':'Supprimer définitivement ton compte LoveGarden ?')+
    (gardenId?' Tu perdras ton accès. Ton partenaire gardera les échanges partagés, sans pouvoir inviter quelqu’un d’autre. Si tu es la dernière personne, tout le jardin sera supprimé.':'')))return;
   if(action==='delete')await reauthenticateWithPopup(user,provider);
   await call({action,gardenId:gardenId||null});
   if(gardenId)localStorage.removeItem('gardens/'+gardenId+'/personal20/'+user.uid);
   if(action==='delete')await signOut(auth);
   location.reload();
  }
 }catch(err){failure(err)}finally{busy=false}
});
page('LoveGarden','Connexion…');
onAuthStateChanged(auth,async current=>{
 if(user && current?.uid!==user.uid)return location.reload();
 user=current;
 if(!user)return page(invite?'Tu as reçu une invitation':'Bienvenue dans LoveGarden',button('login','Continuer avec Google','primary'));
 try{
  const profile=doc(db,'profiles',user.uid);
  gardenId=(await getDocFromServer(profile)).data()?.gardenId;
  if(!gardenId)return welcome();
  if(invite)return page('Jardin déjà associé','<p>Ce compte possède déjà un jardin. L’invitation n’a pas été utilisée.</p>'+button('reset','Mon jardin')+button('logout','Changer de compte'));
  window.loveGardenSession=Object.freeze({uid:user.uid,gardenId});
  onSnapshot(profile,s=>{if(!s.metadata.fromCache && s.data()?.gardenId!==gardenId && !busy)location.reload()},()=>location.reload());
  menu.hidden=false;
  await import('../src/main.js');
 }catch{page('Connexion interrompue',button('reset','Réessayer')+button('logout','Changer de compte'))}
});
