// Season assignment evidence follows V117 managerDraftProfile's accepted sources.
// Season ownership is not proof of weekly ownership or franchise continuity.
export function historicalIdentity({season,rosterId,assignments}={}){
 if(![2024,2025,2026].includes(season)||!(/^[1-9][0-9]{0,7}$/.test(String(rosterId)))||!Array.isArray(assignments)||assignments.length>4096)throw new TypeError('Invalid historical identity input');
 const roster=String(rosterId),owners=new Set();
 for(const a of assignments){
  if(Number(a?.season)!==season||String(a.roster_id)!==roster||!['primary-owner','verified-audit-owner'].includes(a.source))continue;
  if(typeof a.user_id!=='string'||!a.user_id.trim())continue;
  owners.add(a.user_id);
 }
 return {season,rosterId:roster,seasonOwnerId:owners.size===1?[...owners][0]:null,seasonOwnerStatus:owners.size===1?'verified-season-assignment':owners.size?'conflicting':'missing',weeklyOwnerId:null,franchiseId:null};
}
