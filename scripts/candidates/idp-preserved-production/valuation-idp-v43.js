(()=>{const prior=masterRankings;const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));const softplus=x=>x>20?x:Math.log1p(Math.exp(x));function ageOf(id){const p=state.players?.[String(id)]||{},a=Number(p.age);if(Number.isFinite(a)&&a>0)return a;if(p.birth_date){const d=new Date(p.birth_date);if(!Number.isNaN(d.getTime()))return(Date.now()-d.getTime())/(365.2425*86400000)}return null}function roleOf(id){const p=state.players?.[String(id)]||{},vals=[p.position,...(Array.isArray(p.fantasy_positions)?p.fantasy_positions:[])].filter(Boolean).map(v=>String(v).toUpperCase());if(vals.some(v=>['DE','EDGE','DL','DT','NT'].includes(v)))return'EDGE';if(vals.some(v=>['LB','ILB','MLB','OLB'].includes(v)))return'LB';if(vals.some(v=>['S','SS','FS'].includes(v)))return'S';if(vals.some(v=>['CB','DB'].includes(v)))return'DB';return'IDP'}function upsideShield(z,id,baseline){const prod=z.production||{},age=ageOf(id),role=roleOf(id),ev=clamp(0,Number(prod.idpEvidenceV53)||0,1),ppg=clamp(0,(Number(prod.idpPpgPercentileV53)||50)/100,1),spike=clamp(0,(Number(prod.idpSpikePercentileV53)||50)/100,1),tackle=clamp(0,(Number(prod.idpTacklePercentileV53)||50)/100,1),ageWeight=!Number.isFinite(age)?0:age<=26?1:age>=29?0:(29-age)/3,emerging=Number(prod.idpEmergingDisruptiveFactorV62||1)>1.04||Boolean(prod.idpRookieDraft2026V64);let s=0;if(role==='EDGE'&&spike>=.85&&ev>=.20)s=Math.max(s,.68*ageWeight);else if(role==='EDGE'&&spike>=.75&&ev>=.15)s=Math.max(s,Math.max(.52,ppg>=.85?.58:0,ev>=.75&&spike>=.78?.56:0)*ageWeight);if(role==='EDGE'&&ppg>=.90&&ev>=.35)s=Math.max(s,.42);else if(role==='EDGE'&&ppg>=.85&&ev>=.25)s=Math.max(s,.30);if(role==='LB'&&tackle>=.93&&ev>=.20)s=Math.max(s,.45*ageWeight);if(prod.idpYoungProjectionV65){const support=clamp(0,Number(prod.idpYoungContinuousSupport)||0,1);if(role==='EDGE')s=Math.max(s,(ev<.10?.40:.50)*ageWeight*support);if(role==='LB')s=Math.max(s,(ev<.10?.25:.35)*ageWeight*support);}if(emerging&&role==='EDGE')s=Math.max(s,(ev<.10?.40:.50)*ageWeight);if(emerging&&role==='LB')s=Math.max(s,(ev<.10?.25:.35)*ageWeight);if(ev>=.75&&spike>=.90)s=Math.max(s,.42);const elite=.82/(1+Math.exp(-(baseline-3000)/180));return clamp(0,Math.max(s,elite),.88)}// Do not allow V72 compression alone to erase reliably supported dynasty
// market evidence. Require at least two actual independently published IDP
// sources plus verified Sleeper production. This is a smooth, evidence-weighted
// *partial* retention of the consensus gap, not a rank target or hard price floor.
// Bound this extra credit to 1% of the compressed value, scaled by
// independent sources and verified evidence: consensus is already included
// in the 20% IDP baseline, so unchecked source retention double-counts it.
function sourceEvidenceRetentionV72(z,id,compressed){
 const d=state.consensusComposite?.detailsById?.[id]||{},
       sourceNames=(Array.isArray(d.idpSources)?d.idpSources:[])
         .filter(name=>!String(name).endsWith(' (not listed)'));
 const sourceCount=new Set(sourceNames).size,
       c=Number(d.idpValue),
       evidence=clamp(0,Number(z.production?.idpEvidenceV53)||0,1),
       support=sourceCount>=2?Math.min(1,(sourceCount-1)/2):0;
 if(!Number.isFinite(c)||c<=0||support<=0||evidence<=0)
  return{value:compressed,bonus:0,sourceCount,evidence,support};
 const gap=Math.max(0,.72*c-compressed),
       bonus=Math.min(Math.round(gap*.65*support*evidence),Math.round(compressed*.01*support*evidence));
 return{value:compressed+bonus,bonus,sourceCount,evidence,support};
}
// V74: established, independently supported IDP career evidence has already
// been valued in the approved 20/45/35 model. V72's positional compression
// must not erase up to a quarter of that verified dynasty evidence. Preserve
// up to 88% for three-or-more qualifying seasons, full scoring confidence,
// and three independent legitimate dynasty IDP sources, but only up to 2.5%
// incremental uplift beyond the existing V72 compression. No verified scoring or
// fewer than two sources receives zero new retention, including all rookies
// with no completed-year evidence. This affects only the IDP curve.
function verifiedCareerRetentionV74(z,id){
 const p=z.production||{},a=p.a||{},m=p.m||{},
       d=state.consensusComposite?.detailsById?.[id]||{},
       names=(Array.isArray(d.idpSources)?d.idpSources:[])
         .filter(x=>!String(x).endsWith(' (not listed)')),
       sourceCount=new Set(names).size,
       seasons=Math.max(0,Number(a.qualifyingSeasons||m.seasons)||0),
       confidence=clamp(0,Number(m.confidence)||0,1);
 if(sourceCount<2||seasons<1||confidence<=0)
  return{floor:0,sourceCount,seasons,confidence,reliability:0};
 const sourceSupport=clamp(0,(sourceCount-1)/2,1),
       careerEvidence=clamp(0,(seasons-1)/2,1),
       reliability=confidence*sourceSupport*(.35+.65*careerEvidence),
       floor=.76+.12*reliability;
 return{floor,sourceCount,seasons,confidence,sourceSupport,careerEvidence,reliability};
}
function rebuild(z){if(groupPos(z.x)!=='IDP')return z;const baseline=Math.max(1,Number(z.value||1)),id=String(z.x.id),depth=softplus((2900-baseline)/350),rawFactor=Math.exp(-.075*Math.pow(depth,1.8)),shield=upsideShield(z,id,baseline),rawBase=clamp(.46,rawFactor,1),originalFactor=1-(1-rawBase)*(1-shield);if(Math.abs(originalFactor-1)<.002)return z;const role=roleOf(id),age=ageOf(id),t=Math.max(0,Math.min(1,(baseline-350)/375)),baseFloor=.60+.16*t,dbFloorAdjustment=(role==='S'||role==='DB')?-.015:0,matureEdgeAdjustment=role==='EDGE'&&Number.isFinite(age)&&age>=29?-.05*clamp(0,(850-baseline)/250,1):0,roleFloorAdjustment=dbFloorAdjustment+matureEdgeAdjustment,baselineFloor=clamp(.56,baseFloor+roleFloorAdjustment,.78),baseAware=Math.max(rawBase,baselineFloor),servedFactor=baseAware+.75*Math.max(0,originalFactor-baseAware),careerRetention=verifiedCareerRetentionV74(z,id),finalFactor=Math.max(servedFactor,Math.min(careerRetention.floor,servedFactor*1.025)),compressed=Math.max(1,Math.round(baseline*finalFactor)),retention=sourceEvidenceRetentionV72(z,id,compressed),value=retention.value;return{...z,value,production:{...(z.production||{}),idpV72PreSourceRetention:compressed,idpV72PreSourceRetentionExact:baseline*finalFactor,idpV72SourceRetentionBonus:retention.bonus,idpV72SourceEvidenceCount:retention.sourceCount,idpV72SourceEvidenceConfidence:retention.evidence,idpV72SourceEvidenceSupport:retention.support,idpOverallTradeCurveV72:true,idpOverallTradeCurveBaselineV72:baseline,idpOverallTradeCurveExactV72:baseline*finalFactor+retention.bonus,idpOverallTradeCurveFactorV72:Number(finalFactor.toFixed(3)),idpV74OriginalCompressionFactor:Number(servedFactor.toFixed(3)),idpV74VerifiedCareerFloor:Number(careerRetention.floor.toFixed(3)),idpV74VerifiedCareerReliability:Number(careerRetention.reliability.toFixed(3)),idpV74VerifiedCareerSeasons:careerRetention.seasons,idpV74VerifiedCareerSources:careerRetention.sourceCount,idpV74VerifiedCareerConfidence:Number(careerRetention.confidence.toFixed(3)),idpOverallTradeCurveShieldV72:Number(shield.toFixed(3)),idpOverallTradeCurveBaseFactorV72:Number(originalFactor.toFixed(3)),idpOverallTradeCurveRawBaseV72:Number(rawBase.toFixed(3)),idpOverallTradeCurveBaselineFloorV72:Number(baselineFloor.toFixed(3)),idpOverallTradeCurveRoleFloorAdjustmentV72:Number(roleFloorAdjustment.toFixed(3)),idpOverallTradeCurveMatureEdgeAdjustmentV72:Number(matureEdgeAdjustment.toFixed(3)),idpOverallTradeCurveBaseAwareV72:Number(baseAware.toFixed(3)),idpOverallTradeCurveShieldContributionV72:.75,idpOverallTradeCurvePrincipleV72:'continuous-60-to-76-baseline-floor-with-75pct-shield-contribution-and-small-role-calibration'}}}masterRankings=function(){return prior().map(rebuild).sort((a,b)=>b.value-a.value)};ensureMaster=function(){return masterRankCache||(masterRankCache=masterRankings())};masterRankCache=null;valueCache.clear();fitCache.clear();stageCache.clear();window.fflIdpCompressionModelV92='v92-balanced-retention'})();