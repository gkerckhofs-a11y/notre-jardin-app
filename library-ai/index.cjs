'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineString}=require('firebase-functions/params');
const {sourcesFor}=require('./sources.cjs');
const {GoogleAuth}=require('google-auth-library');
const {allowed,request,prompt,parseResult,reserveSlot}=require('./policy.cjs');
const runtime=defineString('JARDIN_AI_RUNTIME'),owner=defineString('JARDIN_AI_OWNER'),partner=defineString('JARDIN_AI_PARTNER');
const credentials=new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']});
exports.jardinGuideAI=onCall({region:'europe-west1',serviceAccount:runtime,minInstances:0,maxInstances:1,concurrency:1,memory:'256MiB',timeoutSeconds:90,cors:true},async r=>{
 if(!allowed(r.auth,[owner.value().toLowerCase(),partner.value().toLowerCase()]))throw new HttpsError('permission-denied','Accès réservé à vos deux comptes.');
 const req=request(r.data);if(!req)throw new HttpsError('invalid-argument','Sujet ou accord manquant.');
 try{
 const project=process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT;if(!/^notre-jardin-[a-z0-9-]+$/.test(project||''))throw Error('Project');
 const client=await credentials.getClient();const bucket=project+'-ai-quota';
 const reserved=await reserveSlot(async name=>{try{await client.request({url:`https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=media&ifGenerationMatch=0&name=${encodeURIComponent(name)}`,method:'POST',data:'1',headers:{'Content-Type':'text/plain'},retry:false,timeout:10000});return true}catch(e){if(e.response?.status===412)return false;throw e}});
 if(!reserved)throw new HttpsError('resource-exhausted','Six demandes quotidiennes pour vous deux. Revenez demain.');
 const references=await sourcesFor(req);if(!references.length)throw Error('No references');
 const result=await client.request({url:`https://aiplatform.eu.rep.googleapis.com/v1/projects/${project}/locations/eu/publishers/google/models/gemini-3.5-flash:generateContent`,method:'POST',data:prompt(req,references),timeout:65000,retry:false});
 return parseResult(result.data,references);
 }catch(e){if(e instanceof HttpsError)throw e;console.warn('Jardin AI request failed without logging personal input.');throw new HttpsError('unavailable','Le guide n’a pas pu produire de réponse sourcée. Réessaie plus tard.');}
});
