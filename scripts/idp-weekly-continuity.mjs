// Both outputs travel in the same Git commit. Keep the preceding week's
// input even when multiple finalized imports revise the current week.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {advance} from './idp-directional-response.mjs';
import {V114_MODEL} from '../netlify/functions/lib/idp-v114-assets.mjs';

const offModes=new Set(['preseason-offseason','postseason-offseason']);
function checkCompact(c){
  assert.ok(c?.complete && c.ok && Number.isInteger(c.currentSeason) && Number.isFinite(Date.parse(c.generatedAt)),'Incomplete import');
  assert.ok(c.weightPlan?.mode==='in-season' || offModes.has(c.weightPlan?.mode),'Unknown season mode');
  if(c.weightPlan.mode==='in-season'){
    assert.equal(c.currentSeasonQualification?.finalGamesOnly,true);
    assert.equal(c.currentSeasonQualification?.fullWeekValuationGate,true);
  }
}
function endpoints(e){
  if(!e)return null;
  const {season,completedWeek,generatedAt,scoringKey}=e;
  return {season,completedWeek,generatedAt,scoringKey,records:Object.fromEntries(Object.entries(e.records)
    .map(([id,{raw,value}])=>[id,{raw,value}]))};
}
export function nextImport(compact,previous,ledger){
  checkCompact(compact);
  assert.ok(!Object.hasOwn(compact,'idpDirectionalEvidence'),'Expected a freshly qualified input');
  let last=null;
  if(previous){
    checkCompact(previous);
    assert.ok(Date.parse(compact.generatedAt)>=Date.parse(previous.generatedAt),'Older import');
    assert.ok(compact.currentSeason>=previous.currentSeason,'Season rollback');
    if(previous.idpDirectionalEvidence || ledger){
      assert.ok(ledger?.model===V114_MODEL && ledger.schema===1 && ledger.generatedAt===previous.generatedAt &&
        ledger.season===previous.currentSeason && ledger.week===previous.completedWeek,'Missing or mismatched weekly ledger');
    }
    if(previous.weightPlan.mode==='in-season'){
      last=advance(previous,ledger?.base??null);
      if(ledger || previous.idpDirectionalEvidence)assert.deepEqual(structuredClone(last),structuredClone(previous.idpDirectionalEvidence),'Prior evidence mismatch');
    }
  }else assert.ok(!ledger,'Orphaned weekly ledger');
  let base=null;
  const output={...compact};
  if(compact.weightPlan.mode==='in-season'){
    if(last && last.season===compact.currentSeason){
      if(last.completedWeek===compact.completedWeek)base=ledger?.base??null;
      else {
        assert.equal(compact.completedWeek,last.completedWeek+1,'Missing finalized week');
        base=endpoints(last);
      }
      assert.equal(compact.idpProductionEvidenceV108?.scoringKey,last.scoringKey,'Scoring settings changed midseason');
    }else if(previous || compact.completedWeek!==1){
      assert.equal(compact.completedWeek,1,'Missing season opener');
      assert.ok(!previous || previous.currentSeason<compact.currentSeason || previous.weightPlan.mode==='preseason-offseason','Season already closed');
    }
    output.idpDirectionalEvidence=advance(compact,base);
  }else{
    assert.ok(!compact.idpProductionEvidenceV108,'Unexpected offseason production');
    assert.ok(!(previous?.currentSeason===compact.currentSeason && compact.weightPlan.mode==='preseason-offseason' &&
      previous.weightPlan.mode!=='preseason-offseason'),'Invalid same-season reset');
  }
  if(previous?.generatedAt===compact.generatedAt){
    const {idpDirectionalEvidence,...original}=previous;
    assert.deepEqual(original,compact,'Conflicting import timestamp');
  }
  return {compact:output,ledger:{schema:1,model:V114_MODEL,season:compact.currentSeason,week:compact.completedWeek,generatedAt:compact.generatedAt,base}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [source,previous,priorLedger,destination,nextLedger]=process.argv.slice(2);
  const read=p=>JSON.parse(readFileSync(p,'utf8'));
  const out=nextImport(read(source),read(previous),priorLedger==='-'?null:read(priorLedger));
  writeFileSync(destination,JSON.stringify(out.compact));
  writeFileSync(nextLedger,JSON.stringify(out.ledger));
}
