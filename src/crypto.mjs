const enc=new TextEncoder(),dec=new TextDecoder();
export function b64(a){let s='';for(const n of new Uint8Array(a))s+=String.fromCharCode(n);return btoa(s).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')}
export function unb64(s){if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Format invalide');let v=s.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(v.padEnd(Math.ceil(v.length/4)*4,'=')),c=>c.charCodeAt(0))}
export function newKey(){return b64(crypto.getRandomValues(new Uint8Array(32)))}
export async function importKey(code){const raw=unb64(code.trim());if(raw.length!==32)throw Error('La clé doit contenir 43 caractères.');return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt'])}
export async function seal(key,path,author,value){const iv=crypto.getRandomValues(new Uint8Array(12));const bytes=enc.encode(JSON.stringify(value));if(bytes.length>46000)throw Error('Contenu trop long');const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('NJ1:'+path+':'+author)},key,bytes);return{iv:b64(iv),cipher:b64(cipher)}}
export async function open(key,path,data){const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(data.iv),additionalData:enc.encode('NJ1:'+path+':'+data.author)},key,unb64(data.cipher));return JSON.parse(dec.decode(plain))}
