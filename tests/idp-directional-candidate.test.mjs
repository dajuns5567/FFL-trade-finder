import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {advance, response} from '../scripts/candidates/idp-directional/response.mjs';

const folder='scripts/candidates/idp-directional/';
const normalizer='modeled-player-values-v319.js';
function fixture(path, rows, reference, width) {
  const players=Object.fromEntries(rows.map(r=>[r.x.id,{fantasy_positions:[r.x.position]}]));
  const currency={playerValueForRank:r=>Math.max(120,10000-6*r),canonicalValue:()=>777,playerValue:()=>777};
  const win={innerWidth:width, state:{players,allAssets:rows.map(r=>r.x)}, tradeValueNormalizationV130:currency,
    ensureMaster:()=>rows,idpDirectionalReferenceRanking:()=>reference,tradeEngine99:{},addEventListener(){}};
  vm.runInNewContext(readFileSync(path,'utf8'),{window:win,document:{readyState:'loading',addEventListener(){},getElementById:()=>null},
    groupPos:a=>a.position==='LB'?'IDP':a.position,setTimeout:()=>0,console});
  assert.equal(win.modeledPlayerValuesV319.install(),true);
  return win;
}

test('actual V319 candidate preserves offensive prices and consumer parity across rank bands',()=>{
  const baseline=Array.from({length:1500},(_,i)=>({x:{type:'player',id:String(i),position:i%3?'LB':'WR'},value:5000-i*2}));
  const revised=baseline.map((r,i)=>({...r,value:r.value+(r.x.position==='LB'?(i%7-3)*83:0)})).sort((a,b)=>b.value-a.value);
  const control=fixture(normalizer,baseline,baseline,1280);
  const outputs=[];
  for(const width of [1280,390]){
    const w=fixture(folder+normalizer,revised,baseline,width);
    const prices=revised.map(r=>w.baseValue(r.x));
    assert.ok(prices.every((p,i)=>i===0||p<=prices[i-1]));
    let changed=0;
    for(const [i,r] of revised.entries()){
      if(r.x.position==='WR')assert.equal(prices[i],control.baseValue(r.x));
      else if(prices[i]!==control.baseValue(r.x))changed++;
      assert.equal(prices[i],w.tradeEngine99.assetValue(r.x));
      assert.equal(prices[i],w.modeledPlayerValuesV319.snapshot().get(r.x.id));
    }
    assert.ok(changed>0);
    assert.equal(w.packageValue([revised[0].x,revised[5].x]),prices[0]+prices[5]);
    assert.equal(w.baseValue({type:'pick'}),777);
    outputs.push(prices);
  }
  assert.deepEqual(outputs[0],outputs[1]);
});
test('bounded response follows either raw direction and holds on a flat observation',()=>{
  for(const raw of [180,315,600,1000,1500])for(const value of [180,500,800,1500]){
    for(const after of [180,raw,raw+.01,1000,1500].filter(x=>x<=1500)){
      const next=response({raw,value},after);
      assert.ok(next>=180 && next<=1500 && Math.abs(next-value)<=40);
      assert.ok((next-value)*(after-raw)>=0);
      if(raw===after)assert.equal(next,value);
    }
  }
});
test('reject missing provenance and discontinuous weeks before advancing',()=>{
  const compact={currentSeason:2026,completedWeek:13,generatedAt:'2026-12-01',weightPlan:{mode:'in-season'}};
  assert.throws(()=>advance(compact),/identity/);
  compact.idpProductionEvidenceV108={schema:1,sourceModel:'research-legacy-fixed-raw-v1',sourceBlob:'83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974',season:2026,completedWeek:13,generatedAt:compact.generatedAt,scoringKey:'[]',records:{sample:{games:1,raw:400,prior:[]}}};
  const seed=advance(compact);
  assert.equal(seed.records.sample.value,400);
  assert.throws(()=>advance(compact,seed),/Discontinuous/);
});

test('reference reuses upstream work only within its terminal ranking generation',()=>{
  const scorer=readFileSync(folder+'valuation-idp-v25-perf.js','utf8');
  const pairing=scorer.slice(scorer.indexOf('let referencePass'),scorer.indexOf('function scoring25'));
  const stage=scorer.split('\n').find(line=>line.startsWith('masterRankings=function(){const inputs='));
  const ctx=vm.createContext({window:{},generation:1,reads:0,adjust:true});
  vm.runInContext(`let masterRankings,batchPlanKey=null;const generation25=()=>String(generation);
    const priorMaster25=()=>{reads++;return [{value:generation}]};
    function model25(z){
      if(!referencePass && adjust){capture.changed=true;return {value:z.value+1}}
      return z;
    }
    ${pairing}
    ${stage}
    const ranked=window.idpDirectionalPairRanker(masterRankings);
    const reference=window.idpDirectionalReferenceRanking;`,ctx);
  const run=code=>vm.runInContext(code,ctx);
  assert.equal(run('const first=ranked(); first[0].value'),2);
  assert.equal(run('reference(first)[0].value'),1);
  assert.equal(run('reference(first)===reference(first)'),true);
  assert.equal(ctx.reads,1);
  assert.equal(run('generation=3; const second=ranked(); reference(second)[0].value'),3);
  assert.equal(ctx.reads,2);
  assert.equal(run('adjust=false;const third=ranked(); reference(third)===third'),true);
});
