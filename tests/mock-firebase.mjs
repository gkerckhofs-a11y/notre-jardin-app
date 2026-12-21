const db = new Map(), listeners=[], auth={};let seq=0,authCB;const user={uid:'alice',email:'alice@example.invalid'};
export const initializeApp=()=>({}),getAuth=()=>auth,getFirestore=()=>db,GoogleAuthProvider=class {},browserLocalPersistence={},setPersistence=async()=>{};
export const onAuthStateChanged=(a,cb)=>{authCB=cb;queueMicrotask(()=>cb(null))},signInWithPopup=async()=>authCB(user),signOut=async()=>authCB(null);
export const doc=(base,path)=>({path:path??base.path+'/'+(++seq),id:(path??String(seq)).split('/').at(-1)}),collection=(base,path)=>({path,id:path,collection:true});
export const query=(ref)=>ref,orderBy=()=>{},limit=()=>{},serverTimestamp=()=>{const timestamp=Date.now();return {toDate:()=>new Date(timestamp)}};
const ds=(r)=>({ref:r,id:r.id,exists:()=>db.has(r.path),data:()=>db.get(r.path)});
export const getDocFromServer=async r=>ds(r);
function emit(){for(const {ref,cb} of [...listeners]){if(ref.collection){let docs=[...db.keys()].filter(p=>p.startsWith(ref.path+'/')).reverse().map(p=>ds(doc(db,p)));cb({docs,metadata:{fromCache:false,hasPendingWrites:false}})}else cb(ds(ref));}}
export const onSnapshot=(ref,...args)=>{const entry={ref,cb:typeof args[0]==='function'?args[0]:args[1]};listeners.push(entry);queueMicrotask(emit);return()=>{let i=listeners.indexOf(entry);if(i>=0)listeners.splice(i,1)}};
export const setDoc=async(r,v)=>{db.set(r.path,v);emit()},deleteDoc=async r=>{db.delete(r.path);emit()},runTransaction=async(_,fn)=>{if(window.mockTransactionFailure){const code=window.mockTransactionFailure;window.mockTransactionFailure=null;throw Object.assign(Error('simulated'),{code})}return fn({get:async r=>ds(r),set:(r,v)=>{db.set(r.path,v);emit()}})};
window.mockPut=async(path,v)=>setDoc(doc(db,path),v);

export const getFunctions=()=>({}),httpsCallable=()=>async data=>{window.lastAiRequest=data;return {data:{title:'Séance fictive',intro:'Intro fictive',facts:['Fait fictif'],quiz:[{q:'Question ?',choices:['A','B','C'],answer:0,why:'Explication fictive'}],debate:['Question 1','Question 2'],activity:'Activité',sources:[{title:'Source',uri:'https://example.invalid'}]}}};
