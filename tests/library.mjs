import assert from 'node:assert/strict';
import {topics,weeklyTopic,cleanLearning,completedCount,markExplored,discoveryEvent,parseLibrary} from '../src/library.mjs';
import {libraryDiscover,libraryNotebook} from '../src/library-ui.mjs';
assert.equal(topics.length,6);
assert.equal(weeklyTopic(new Date('2026-12-21T00:00:00Z')).id,'tango');
assert.equal(weeklyTopic(new Date('2026-12-27T23:01:00Z')).id,'moon');
assert.equal(weeklyTopic(new Date('2027-02-01T12:00:00Z')).id,'tango');
for(const t of topics){assert.equal(t.quiz.length,2);assert(t.url.startsWith('https://'));for(const q of t.quiz){assert(q.answer>=0&&q.answer<q.choices.length);assert.equal(q.choices.length,3);}}
assert.deepEqual(cleanLearning({tango:['a','a',null,'b','c'],fake:['a','b']}),{tango:['a','b']});
const g={stock:{},learning:{}};
for(const t of topics.slice(0,3)){assert(markExplored(g,t.id,'alice'));assert(!markExplored(g,t.id,'alice'));assert(markExplored(g,t.id,'bob'));assert(!markExplored(g,t.id,'bob'));}
assert.equal(completedCount(g.learning),3);assert.equal(g.stock.oak,1);assert(!markExplored(g,'fake','alice'));
assert(markExplored(g,'moon','alice')===false);
assert(markExplored(g,'leaves','alice'));assert(markExplored(g,'leaves','bob'));assert.equal(g.stock.oak,1);
assert.deepEqual(discoveryEvent('tango',' test ').library,{version:1,topic:'tango'});assert.throws(()=>discoveryEvent('tango',''));assert.throws(()=>discoveryEvent('fake','test'));assert.equal(parseLibrary({version:2,topic:'tango'}),null);
const note='<img src=x onerror=alert(1)>';
assert(libraryDiscover({topic:'tango',step:0,answers:{},note},g,'alice').includes('&lt;img'));
assert(libraryNotebook([{library:{topic:'tango'},text:note,uid:'alice',id:'1'}],'alice',false).includes('&lt;img'));
console.log('PASS Library: weekly rotation, source links, quizzes, private notebook, two-person progress and unique oak');
