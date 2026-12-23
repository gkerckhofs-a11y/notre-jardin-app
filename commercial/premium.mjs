export const manage='https://play.google.com/store/account/subscriptions?sku=lovegarden_premium&package=be.leludificateur.lovegarden';
export function intent(ticket){
 if(!/^[a-f0-9]{64}$/.test(ticket))throw Error('invalid');
 return 'intent://premium?ticket='+ticket+'#Intent;scheme=lovegarden;package=be.leludificateur.lovegarden;end';
}
export function display(result){
 const active=result.active&&result.until>Date.now();
 const action=(plan,label)=>'<button class="secondary" data-lg="'+plan+'">'+label+'</button>';
 const support='<p><a target="_blank" rel="noopener noreferrer" href="'+manage+'">Gérer ou résilier dans Google Play</a></p>';
 let body;
 if(active){
  const date=new Date(result.until).toLocaleDateString('fr-BE');
  body='<h3>Premium pour deux</h3><p>Abonnement '+(result.plan==='annual'?'annuel':'mensuel')+
   (result.mine?' facturé sur ton compte Google Play.':' pris en charge par ton partenaire.')+'</p>'+
   (result.grace?'<p>Paiement à régulariser dans Google Play.</p>':'<p>'+(result.renewing?'Renouvellement prévu le ':'Accès jusqu’au ')+date+'.</p>')+
   (result.mine?support:'');
 }else if(result.blocked){
  body='<h3>Abonnement en attente ou suspendu</h3><p>Vérifiez le paiement du compte abonné avant de souscrire à nouveau.</p>'+(result.mine?support:'');
 }else{
  body='<h3>Passer à Premium</h3><p>Un abonnement partagé par les deux membres du jardin. Renouvellement automatique jusqu’à résiliation dans Google Play.</p>'+
    '<div class="actions">'+action('monthly','3,99 € par mois')+action('annual','39,99 € par an')+'</div>'+support;
 }
 return body+'<div class="actions">'+action('restore','Restaurer mes achats')+action('refresh','Actualiser')+'</div><p id="checkout" role="status"></p>';
}
