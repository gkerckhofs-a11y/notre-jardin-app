import {invitationKinds,exercises,questions,invitations,allowedActions} from './refuge.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status={pending:'En attente',accepted:'Acceptée',declined:'Pas maintenant',withdrawn:'Retirée',closed:'Terminée'};
const actions={accept:'Accepter',decline:'Pas maintenant',withdraw:'Retirer ma proposition',close:'Clore ce moment'};
const tabs={dialogue:'Dialogue',invites:'Invitations',exercises:'Exercices'};
const dateText=at=>new Intl.DateTimeFormat('fr-BE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Brussels'}).format(new Date(at));
export function refugeHeader(state,events,uid){
 const hasPending=invitations(events).some(v=>v.status==='pending'&&v.uid!==uid&&v.date);
 return '<div class="refuge-hero"><div><h2>Le Refuge</h2><p>Un espace pour nous écouter, sans tabou ni jugement.</p></div><img src="plants/bench.webp" alt=""></div>'+
 '<nav class="refuge-tabs" aria-label="Le Refuge">'+Object.entries(tabs).map(([id,label])=>'<button data-refuge-tab="'+id+'" class="'+(id===state.pane?'active':'')+'" aria-pressed="'+(id===state.pane)+'">'+label+(id==='invites'&&hasPending?' <span class="refuge-dot" aria-label="Invitation reçue"></span>':'')+'</button>').join('')+'</nav>';
}
export function refugeDialogue(state){
 return '<section class="panel refuge-panel"><h3>Comment aimerais-tu en parler ?</h3><div class="refuge-quick">'+[
 ['👂','Être écouté·e','J’aimerais que tu m’écoutes, sans chercher de solution.'],
 ['💛','Exprimer mon besoin','En ce moment, j’aurais besoin de…'],
 ['🌿','Prendre une pause','J’ai besoin de faire une pause. Nous pourrons reprendre quand nous en aurons tous les deux envie.'],
 ['🤍','Remercier','J’aimerais te remercier pour…']
 ].map(([icon,label,text])=>'<button class="secondary refuge-chip" data-starter="'+esc(text)+'"><span aria-hidden="true">'+icon+'</span>'+label+'</button>').join('')+'</div><p class="sub">Ces amorces restent dans ton brouillon jusqu’à ce que tu choisisses de les envoyer.</p><details class="refuge-agreement"><summary>Notre cadre de dialogue</summary><ul><li>Parler de ce que je ressens plutôt que de présumer ce que l’autre pense.</li><li>Respecter un non, un silence ou un besoin de pause.</li><li>Ne pas exiger une réponse, un accord ou un pardon.</li><li>Chacun peut quitter la conversation à tout moment.</li></ul></details></section>'+
 '<section class="panel refuge-question"><h3>Une question pour se découvrir</h3><p>'+esc(questions[state.question])+'</p><div class="actions"><button class="secondary" data-act="refuge-next-question">Autre question</button><button class="link" data-starter="'+esc(questions[state.question])+'">En parler</button></div></section>';
}
export function refugeInvites(state,events,uid,hasMore){
 const all=invitations(events),selected=invitationKinds[state.type],active=all.filter(x=>['pending','accepted'].includes(x.status)),past=all.filter(x=>!['pending','accepted'].includes(x.status));
 const card=v=>refugeCard(v,state,uid);
 return '<section class="panel refuge-panel"><h3>Proposer un moment à deux</h3><p class="sub">Une invitation n’est jamais une obligation. Tu peux aussi prendre une pause sans attendre de réponse.</p><div class="refuge-types">'+Object.entries(invitationKinds).map(([id,v])=>'<button class="refuge-type '+(state.type===id?'selected':'')+'" data-refuge-type="'+id+'" aria-pressed="'+(state.type===id)+'"><span>'+v.icon+'</span>'+esc(v.label)+'</button>').join('')+'</div>'+
 '<p class="refuge-preview">'+esc(selected.intro)+'</p><label for="refuge-time">Moment proposé (facultatif, heure de ton appareil)</label><input id="refuge-time" type="datetime-local" value="'+esc(state.time)+'"><label for="refuge-note">Un mot facultatif</label><textarea id="refuge-note" maxlength="600" rows="3" placeholder="Sans pression, à ton rythme…">'+esc(state.note)+'</textarea><div class="actions"><button class="primary" data-act="refuge-invite">Envoyer la proposition</button></div></section>'+
 '<section class="section"><h2>Nos propositions</h2>'+(active.length?active.map(card).join(''):'<p class="panel sub">Il n’y a pas de proposition en cours.</p>')+'</section>'+
 (past.length?'<section class="section"><h2>Propositions passées</h2>'+past.map(card).join('')+'</section>':'')+
 (hasMore?'<div class="actions"><button class="secondary" data-act="older">Afficher les propositions plus anciennes</button></div>':'');
}
export function refugeExercises(state){
 const exercise=exercises.find(e=>e.id===state.exercise)||exercises[0],step=exercise.steps[state.step]||exercise.steps[0];
 return '<section class="panel refuge-panel"><h3>Un petit pas, ensemble</h3><p class="sub">Activités facultatives, sans score. Arrêtez à tout moment, ou choisissez de les pratiquer hors écran.</p><div class="refuge-exercises">'+exercises.map(e=>'<button class="refuge-type '+(exercise.id===e.id?'selected':'')+'" data-refuge-exercise="'+e.id+'" aria-pressed="'+(exercise.id===e.id)+'"><strong>'+esc(e.title)+'</strong><span class="sub">'+esc(e.desc)+'</span></button>').join('')+'</div></section>'+
 '<section class="panel refuge-step"><p class="sub">Étape '+(state.step+1)+' sur '+exercise.steps.length+'</p><h3>'+esc(step.title)+'</h3><p>'+esc(step.detail)+'</p><div class="actions"><button class="secondary" data-act="refuge-prev-step" '+(state.step===0?'disabled':'')+'>Précédent</button><button class="primary" data-act="refuge-next-step">'+(state.step===exercise.steps.length-1?'Recommencer':'Suite')+'</button></div><button class="link" data-starter="'+esc(step.starter)+'">Préparer un message</button><button class="link" data-refuge-tab="dialogue">Revenir au dialogue</button></section>';
}

export function refugeCard(v,state,uid){const type=invitationKinds[v.refuge.type],own=v.uid===uid,choices=allowedActions(v,uid);
 return '<article class="refuge-invite"><div class="refuge-invite-head"><span class="refuge-symbol" aria-hidden="true">'+type.icon+'</span><div><h3>'+esc(type.label)+'</h3><p class="sub">'+(own?'Ma proposition':'Proposition de mon partenaire')+'</p></div><span class="refuge-status">'+(v.date?status[v.status]:'En cours d’envoi')+'</span></div>'+
 (v.refuge.at?'<p class="refuge-time">Moment proposé : '+esc(dateText(v.refuge.at))+' (Belgique)</p>':'<p class="sub">Sans horaire imposé</p>')+
 (v.refuge.type==='pause'?'<p class="sub">Une pause se respecte, même sans accord. La proposition concerne seulement le moment de reprise éventuel.</p>':'')+
 (v.refuge.note?'<p class="refuge-note">'+esc(v.refuge.note)+'</p>':'')+
 (choices.length?'<div class="actions">'+choices.map(action=>'<button class="'+(action==='accept'?'primary':'secondary')+'" data-refuge-reply="'+action+'" data-target="'+esc(v.id)+'" '+(state.pending.includes(v.id)?'disabled':'')+'>'+(action==='accept'&&v.refuge.type==='pause'?'D’accord pour une reprise':actions[action])+'</button>').join('')+'</div>':'')+'</article>'}
