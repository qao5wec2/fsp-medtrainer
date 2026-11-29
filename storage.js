/* Independent of the DOM so the storage layer can be tested in Node. */
(function(root){
  'use strict';
  const KEY='fsp_progress_v1';
  const fresh=()=>({version:1,terms:{},quizScores:[],streak:{current:0,best:0,lastDay:null},settings:{theme:'system',language:'both',direction:'term-de',dailyNew:10,dailyReview:10,speechSpeed:1,fontSize:1},lastPosition:null,activity:{},matchingTimes:{}});
  function object(x){return x!==null&&typeof x==='object'&&!Array.isArray(x);}
  function normalize(x){
    const base=fresh(); if(!object(x)||x.version!==1)return base;
    for(const k of ['terms','streak','settings','activity','matchingTimes'])if(object(x[k]))base[k]={...base[k],...x[k]};
    if(Array.isArray(x.quizScores))base.quizScores=x.quizScores;
    if(object(x.lastPosition))base.lastPosition=x.lastPosition;
    if(!['system','light','dark'].includes(base.settings.theme))base.settings.theme='system';
    return base;
  }
  function read(storage){try{const raw=(storage??root.localStorage).getItem(KEY);return {state:normalize(raw?JSON.parse(raw):null),warning:''};}catch(e){return {state:fresh(),warning:'Der lokale Speicher ist nicht verfügbar oder beschädigt. Änderungen werden möglicherweise nicht gespeichert.'};}}
  function write(state,storage){try{(storage??root.localStorage).setItem(KEY,JSON.stringify(state));return true;}catch(e){return false;}}
  // Subtract four hours in local wall time to make the study day start at 04:00.
  function studyDay(date=new Date()){const d=new Date(date);if(d.getHours()<4)d.setDate(d.getDate()-1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  function termState(state,id){const t=Object.prototype.hasOwnProperty.call(state.terms,id)?state.terms[id]:null;return object(t)?{box:0,due:null,starred:false,wrong:0,...t}:{box:0,due:null,starred:false,wrong:0};}
  function counts(state,terms,today=studyDay()){let known=0,due=0,newCount=0;for(const term of terms){const t=termState(state,term.id);if(t.box>=2)known++;if(!t.box)newCount++;else if(t.due&&t.due<=today)due++;}return {known,due,newCount,total:terms.length};}
  const api={KEY,fresh,normalize,read,write,studyDay,termState,counts};root.FSPStorage=api;if(typeof module==='object')module.exports=api;
})(globalThis);
