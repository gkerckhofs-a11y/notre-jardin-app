import assert from 'node:assert/strict';
import {allowed,request,prompt,parseResult,reserveSlot} from '../library-ai/policy.cjs';
import {validAiResult,aiEvent,parseAi} from '../src/ai-data.mjs';
import {aiPanel,newAiState} from '../src/ai-ui.mjs';
const auth={uid:'a',token:{email:'a@gmail.com',email_verified:true,firebase:{sign_in_provider:'google.com'}}};
assert(allowed(auth,['a@gmail.com','b@gmail.com']));assert(!allowed(auth,['a@gmail.com','a@gmail.com']));assert(!allowed({...auth,token:{...auth.token,email_verified:false}},['a@gmail.com','b@gmail.com']));assert(!allowed(auth,['c@gmail.com','b@gmail.com']));
const req={room:'library',mode:'coffee',topic:'La Lune',question:'',consent:true};assert(request(req));assert(!request({...req,consent:false}));assert(!request({...req,conversation:'secret'}));assert(!request({...req,room:'other'}));assert(!request({...req,question:'x'.repeat(501)}));
for(const room of ['library','refuge','boudoir'])for(const mode of ['coffee','salon','explore'])assert(prompt(request({...req,room,mode}),[{title:'Source',summary:'Fait'}]).systemInstruction.parts[0].text.includes('références')); 
const base={title:'Fictif',intro:'Intro',facts:['Un fait'],quiz:[{q:'Question',choices:['a','b','c'],answer:1,why:'Explication'}],debate:['Une','Deux'],activity:'Activité'};
const response={candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(base)}]},groundingMetadata:{groundingChunks:[{web:{title:'Source',uri:'https://example.invalid'}}],searchEntryPoint:{renderedContent:'<div>Recherche</div>'}}}]};const references=[{title:"Source",uri:"https://example.invalid",summary:"Un fait"}];const result=parseResult(response,references);assert(validAiResult(result));assert(parseAi(aiEvent('boudoir',result).ai));assert.throws(()=>parseResult(response,[]));assert(!validAiResult({...result,sources:[{title:'bad',uri:'javascript:alert(1)'}]}));
const occupied=new Set();const create=async n=>!occupied.has(n)&&(occupied.add(n),true);for(let i=0;i<6;i++)assert(await reserveSlot(create,new Date('2026-12-21T12:00Z')));assert(!(await reserveSlot(create,new Date('2026-12-21T12:00Z'))));assert(await reserveSlot(create,new Date('2026-12-21T23:01Z')));
assert(aiPanel('library',{...newAiState(),result:{...result,title:'<script>test</script>'}},[],'a',true).includes('&lt;script&gt;test&lt;/script&gt;'));
console.log('PASS AI auth, input isolation, modes, grounding, result validation, quota, escaped rendering');
import {markAiExplored,markExplored,totalDiscoveries} from '../src/library.mjs';
const garden={learning:{},aiLearning:{},stock:{}};for(const id of ['one','two'])for(const uid of ['a','b'])assert(markAiExplored(garden,id,uid));assert.equal(totalDiscoveries(garden),2);assert(markExplored(garden,'tango','a'));assert(markExplored(garden,'tango','b'));assert.equal(garden.stock.oak,1);assert(!markAiExplored(garden,'one','a'));for(const uid of ['a','b'])assert(markAiExplored(garden,'three',uid));assert.equal(garden.stock.oak,1);
import {sourcesFor} from '../library-ai/sources.cjs';
let url;const refs=await sourcesFor(req,async u=>{url=u;return {ok:true,json:async()=>({query:{pages:[{title:'La Lune',extract:'Une source fictive',fullurl:'https://fr.wikipedia.org/wiki/Lune'},{title:'bad',extract:'bad',fullurl:'https://example.invalid'}]}})}});assert.equal(refs.length,1);assert.equal(url.searchParams.get('gsrsearch'),'La Lune');assert(!url.href.includes('question'));assert((await sourcesFor({...req,room:'boudoir'},()=>{throw Error('Network forbidden')})).some(x=>x.title.includes('OMS')));

import {requestFor,starterAt} from '../src/ai-ui.mjs';
for(const room of ['refuge','library','boudoir']){
 const s={...newAiState(),question:starterAt(room,0),memory:'repère non sélectionné'};
 const data=requestFor(room,s);assert(request(data));assert(!JSON.stringify(data).includes(s.memory));
 s.lastTopic=data.topic;s.result=result;assert(requestFor(room,s).question.includes(result.intro));
 s.question='x'.repeat(500);assert.equal(requestFor(room,s).question.length,500);
 s.topic='Sujet différent';s.question='autre question';assert.equal(requestFor(room,s).question,s.question);
}
console.log('PASS Jardinier: three rooms, editable bounded context, no implicit memory');
