import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const script=readFileSync(new URL('../fleeced-intelligence-v1.js',import.meta.url),'utf8');
function fixture(){
 const values=new Map([['1',3300],['2',4100],['3',5000],['4',2200]]);
 const players={'1':{full_name:'Dallas Turner',fantasy_positions:['LB']},'2':{full_name:'Brian Branch',fantasy_positions:['DB']},'3':{full_name:'Chris Smith',fantasy_positions:['WR']},'4':{full_name:'Chris Smith',fantasy_positions:['RB']},'5':{full_name:'Missing Player',fantasy_positions:['TE']}};
 const state={players,allAssets:Object.keys(players).map(id=>({type:'player',id,owner:id==='2'?2:1})),teams:[{id:1,name:'Team One'},{id:2,name:'Team Two'}],lastUpdate:'2026-12-12T00:00:00.000Z'};
 const w={Map,Set,state,modeledPlayerValuesV319:{ready:true,meta:{ready:true,version:3,count:4},snapshot:()=>new Map(values)},__fllValueRefresh:{phase:'complete',inFlight:false},__fllConsensusRefresh:{complete:true,ok:true,successful:7,total:7,completedAt:state.lastUpdate},fetch(){throw Error('network forbidden')},ensureMaster(){throw Error('rebuild forbidden')},baseValue(){throw Error('fallback forbidden')}};
 vm.runInNewContext(script,w);return {w,values,api:w.fleecedIntelligenceV1};
}
test('canonical snapshot comparison uses exact committed values without recomputing or changing source',()=>{const {w,values,api}=fixture(),before=JSON.stringify(w.state);const r=api.ask('Compare Dallas Turner and Brian Branch');assert.equal(r.status,'ok');assert.equal(r.difference,-800);assert.equal(r.players[0].value,3300);assert.equal(r.players[1].owner.name,'Team Two');assert.equal(JSON.stringify(w.state),before);assert.equal(values.get('1'),3300);assert.match(api.describe(r),/not a trade fairness score/);});
test('value and owner questions resolve actual loaded names and team identities',()=>{const {api}=fixture();assert.equal(api.ask('What is Brian Branch worth?').players[0].value,4100);assert.equal(api.ask('Who owns Dallas Turner?').players[0].owner.id,1);assert.equal(api.ask('Value of id:2').players[0].name,'Brian Branch');});
test('duplicate names and unknown entities never silently select a player',()=>{const {api}=fixture();const r=api.ask('Value of Chris Smith');assert.equal(r.status,'ambiguous');assert.equal(r.matchCount,2);assert.equal(api.ask('Value of nonexistent').status,'not-found');assert.equal(api.ask('Compare Dallas Turner vs Dallas Turner').status,'same-player');});
test('missing or malformed values never fall back to fabricated prices',()=>{const {api,values}=fixture();assert.equal(api.ask('Value of Missing Player').status,'missing-data');assert.equal(api.ask('Who owns Missing Player').status,'ok');values.set('1',0);const r=api.ask('Compare Dallas Turner and Brian Branch');assert.equal(r.status,'missing-data');assert.equal(r.players[0].value,null);assert.equal(r.difference,undefined);});
test('incomplete refresh, unavailable model and inconsistent snapshot refuse comparison',()=>{const {w,api}=fixture();w.__fllValueRefresh.inFlight=true;assert.equal(api.ask('Value of Dallas Turner').status,'unavailable');w.__fllValueRefresh.inFlight=false;w.modeledPlayerValuesV319.ready=false;assert.equal(api.ask('Value of Dallas Turner').status,'unavailable');w.modeledPlayerValuesV319.ready=true;w.modeledPlayerValuesV319.meta.count=9;assert.equal(api.ask('Value of Dallas Turner').status,'unavailable');});
test('partial or retained consensus is disclosed without claiming freshness',()=>{const {w,api}=fixture();w.__fllConsensusRefresh.successful=5;w.__fllConsensusRefresh.ok=false;const r=api.ask('Source status');assert.equal(r.provenance.refresh,'partial-or-retained');assert.match(api.describe(r),/5\/7/);assert.doesNotMatch(api.describe(r),/All 7 sources reported refreshed/);w.__fllValueRefresh.phase='complete-with-lkg';assert.equal(api.ask('Value of Dallas Turner').status,'ok');});
test('conflicting ownership and unverified roster identities are not presented as fact',()=>{const {w,api}=fixture();w.state.allAssets.push({type:'player',id:'1',owner:2});assert.equal(api.ask('Who owns Dallas Turner').status,'missing-data');assert.equal(api.ask('Value of Dallas Turner').players[0].owner,null);});
test('unsupported requests, bounded input and snapshot changes fail safely',()=>{const {w,api}=fixture();assert.equal(api.ask('submit this trade').status,'unsupported');assert.equal(api.ask('x'.repeat(241)).status,'unsupported');const original=w.modeledPlayerValuesV319.snapshot;w.modeledPlayerValuesV319.snapshot=()=>{const v=original();w.modeledPlayerValuesV319.meta.version++;return v};assert.equal(api.ask('Value of Dallas Turner').status,'unavailable');});
test('opt-in panel is idempotent and renders answers as text without network or HTML injection',()=>{
 const {w,api}=fixture();let doc;
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.ownerDocument=doc;this.style={};this.listeners={};this.attrs={};}
  append(...nodes){this.children.push(...nodes)}
  addEventListener(type,fn){this.listeners[type]=fn}
  setAttribute(key,val){this.attrs[key]=val}
  set innerHTML(_){throw Error('HTML injection prohibited')}
 }
 doc={createElement:tag=>new Element(tag)};
 const host=new Element('div'),panel=api.mount(host);assert.equal(api.mount(host),panel);assert.equal(host.children.length,1);
 const [,form,output]=panel.children,input=form.children[0].children[0];
 input.value='Compare Dallas Turner and Brian Branch';let prevented=false;form.listeners.submit({preventDefault(){prevented=true}});assert.equal(prevented,true);assert.match(output.textContent,/800 more canonical value/);assert.equal(output.attrs.role,'status');
 w.state.players['1'].full_name='<img onerror=alert(1)>';input.value='Value of id:1';form.listeners.submit({preventDefault(){}});assert.match(output.textContent,/<img onerror=alert\(1\)>/);assert.throws(()=>api.mount(null),/Explicit local host required/);
});
test('unavailable source status explicitly explains why comparison is blocked',()=>{const {w,api}=fixture();w.modeledPlayerValuesV319.meta.count=500;const r=api.ask('Source status');assert.equal(r.status,'unavailable');assert.match(api.describe(r),/snapshot is unavailable for comparisons/);});
