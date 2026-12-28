// Exact existing production audit evidence, pinned to 273df2d4133b2c29898f77c85c390908d14f5505.
// Apply only when primary owner is absent, as in League Hub.
const VERIFIED_HISTORICAL_MANAGER_ASSIGNMENTS={
  2025:{
    '8':{user_id:'1114044533941133312',sleeper_id:'ryanpuccino',source:'sleeper-data audit: 2024 roster continuity + 2025 roster-8 activity'},
    '14':{user_id:'1118978561446207488',sleeper_id:'TyScally',source:'sleeper-data audit: 2024 roster continuity + 2025 roster-14 activity'},
    '26':{user_id:'736949448093097984',sleeper_id:'ImQuinning',source:'sleeper-data audit: 2024 roster continuity + 2025 roster-26 activity'}
  }
};
export function historicalRosterAssignments(season,rosters){
 if(![2024,2025,2026].includes(season)||!Array.isArray(rosters)||rosters.length!==32||new Set(rosters.map(r=>String(r?.roster_id))).size!==32||rosters.some(r=>!Number.isInteger(r?.roster_id)||r.roster_id<1||r.roster_id>32))throw Error('Invalid roster evidence');
 return rosters.flatMap(r=>{const primary=typeof r.owner_id==='string'&&r.owner_id.trim()?r.owner_id:null;const audit=VERIFIED_HISTORICAL_MANAGER_ASSIGNMENTS[season]?.[String(r.roster_id)];const uid=primary||audit?.user_id;return uid?[{season,roster_id:String(r.roster_id),user_id:uid,source:primary?'primary-owner':'verified-audit-owner'}]:[];});
}
