const enc=new TextEncoder(),dec=new TextDecoder();
export function b64(a){let s='';for(const n of new Uint8Array(a))s+=String.fromCharCode(n);return btoa(s).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')}
export function unb64(s){if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Format invalide');let v=s.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(v.padEnd(Math.ceil(v.length/4)*4,'=')),c=>c.charCodeAt(0))}
export function newKey(){return b64(crypto.getRandomValues(new Uint8Array(32)))}
export async function importKey(code){const raw=unb64(code.trim());if(raw.length!==32)throw Error('La clé doit contenir 43 caractères.');return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt'])}
export async function seal(key,path,author,value){const iv=crypto.getRandomValues(new Uint8Array(12));const bytes=enc.encode(JSON.stringify(value));if(bytes.length>46000)throw Error('Contenu trop long');const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('NJ1:'+path+':'+author)},key,bytes);return{iv:b64(iv),cipher:b64(cipher)}}
export async function open(key,path,data){const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(data.iv),additionalData:enc.encode('NJ1:'+path+':'+data.author)},key,unb64(data.cipher));return JSON.parse(dec.decode(plain))}

// Versioned key wrapping. The immutable recovery key still encrypts all content.
export const PASSPHRASE_ITERATIONS=600000;
export function validPhrase(value){
 return typeof value==='string'&&value===value.trim()&&[...value.normalize('NFC')].length>=10&&[...value].length<=200&&!/[\x00-\x1f\x7f]/.test(value);
}
async function phraseKey(phrase,salt){
 if(!validPhrase(phrase))throw Error('La phrase doit contenir 10 à 200 caractères, sans espaces aux extrémités.');
 const material=await crypto.subtle.importKey('raw',enc.encode(phrase.normalize('NFC')),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:PASSPHRASE_ITERATIONS},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const wrapAAD=author=>enc.encode('NJ1:shared/passphrase:v1:'+author);
export async function wrapRecovery(code,phrase,author){
 const raw=unb64(code.trim());
 if(raw.length!==32||typeof author!=='string'||!author||author.length>128)throw Error('Clé de secours invalide');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 try{
  const k=await phraseKey(phrase,salt);
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:wrapAAD(author)},k,raw);
  return {version:1,author,salt:b64(salt),iv:b64(iv),cipher:b64(cipher)};
 }finally{raw.fill(0)}
}
export async function unwrapRecovery(phrase,data){
 if(!data||data.version!==1||typeof data.author!=='string'||!data.author||data.author.length>128)throw Error('Format de phrase inconnu');
 const salt=unb64(data.salt),iv=unb64(data.iv),cipher=unb64(data.cipher);
 if(salt.length!==16||iv.length!==12||cipher.length!==48)throw Error('Format de phrase invalide');
 const k=await phraseKey(phrase,salt);
 const raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:wrapAAD(data.author)},k,cipher));
 try{if(raw.length!==32)throw Error('Clé de secours invalide');return b64(raw)}finally{raw.fill(0)}
}
