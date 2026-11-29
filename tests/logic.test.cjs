const assert=require('assert');const L=require('../js/logic.js');
// Leitner
let c=L.review(null,true,'2026-11-29');assert.equal(c.box,1);assert.equal(c.due,'2026-11-30');
c=L.review(c,true,'2026-11-30');assert.equal(c.box,2);assert.equal(c.due,'2026-12-02');
c=L.review(c,true,'2026-12-02');assert.equal(c.box,3);assert.equal(c.due,'2026-12-06');
c=L.review(c,true,'2026-12-06');assert.equal(c.box,4);assert.equal(c.due,'2026-12-14');
c=L.review(c,true,'2026-12-14');assert.equal(c.box,5);assert.equal(c.due,'2026-12-30');
c=L.review(c,true,'2026-12-30');assert.equal(c.box,5);
c=L.review(c,false,'2026-12-30');assert.equal(c.box,1);assert.equal(c.due,'2026-12-31');
assert.ok(L.isDue(c,'2026-12-31'));assert.ok(!L.isDue(c,'2026-12-30'));
// Typing
assert.equal(L.checkTyped('Faezes','Fäzes'),'exact');
assert.equal(L.checkTyped('Raenal','Ränal'),'exact');
assert.equal(L.checkTyped('cephalon','Caput, Cephalon'),'exact');
assert.equal(L.checkTyped('Caput, Cephalon','Caput, Cephalon*'),'exact');
assert.equal(L.checkTyped('Cephalom','Caput, Cephalon'),'typo');
assert.equal(L.checkTyped('xyz','Caput'),'wrong');
assert.equal(L.checkTyped('','Caput'),'wrong');
assert.equal(L.checkTyped('Mundregion','Regio oralis / Mundregion'),'exact');
// Filters
const T=[{id:'a',term:'A',dep:'X',page:1,red:true,star:false,vip:true},{id:'b',term:'B',dep:'Y',page:6,red:false,star:true,vip:true},{id:'c',term:'C',dep:'X',page:11,vip:false},{id:'n',term:'',dep:'X',page:2,note:true}];
const P={cards:{c:{box:3,bad:1,ok:2,star:true,due:'2026-11-01'},a:{box:1,bad:0,ok:1,due:'2026-12-31'}}};
const ids=f=>L.filterTerms(T,f,P,'2026-11-29').map(t=>t.id).join('');
assert.equal(ids({}),'abc');assert.equal(ids({mode:'red'}),'a');assert.equal(ids({mode:'pdfstar'}),'b');assert.equal(ids({mode:'vip'}),'ab');
assert.equal(ids({mode:'star'}),'c');assert.equal(ids({mode:'unknown'}),'ab');assert.equal(ids({mode:'wrong'}),'c');assert.equal(ids({mode:'due'}),'c');
assert.equal(ids({deps:['X']}),'ac');assert.equal(ids({from:5,to:12}),'bc');assert.equal(ids({from:1,to:5}),'a');
assert.equal(ids({deps:['X'],mode:'vip',from:1,to:5}),'a');
assert.deepEqual(L.parseRange('1-5'),{from:1,to:5});assert.deepEqual(L.parseRange('12 – 10'),{from:10,to:12});assert.equal(L.parseRange('abc'),null);
// Streaks
const d={'2026-11-27':{n:3},'2026-11-28':{n:1},'2026-11-29':{n:2},'2026-11-20':{n:1},'2026-11-19':{n:1},'2026-11-18':{n:1},'2026-11-17':{n:1}};
assert.deepEqual(L.streaks(d,'2026-11-29'),{current:3,longest:4});
assert.deepEqual(L.streaks(d,'2026-11-30'),{current:3,longest:4});
assert.deepEqual(L.streaks(d,'2026-12-02'),{current:0,longest:4});
// Distractors
const pool=[...Array(20)].map((_,i)=>({id:'t'+i,term:'T'+i,de:'Bedeutung '+i,dep:i<10?'X':'Y'}));
const ds=L.distractors(pool[0],pool,t=>t.de,3);assert.equal(ds.length,3);assert.ok(ds.every(x=>x.id!=='t0'));
console.log('logic tests passed');
