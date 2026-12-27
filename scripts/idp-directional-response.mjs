// The first snapshot is the accepted five-observation model at the cutover.
// Carry state only between consecutive finalized weeks of the same season.
const weights = [.35, .25, .18, .13, .09];
const score = value => Number.isFinite(value) && value >= 180 && value <= 1500;

function legacy(record) {
  let sum = record.raw * weights[0], total = weights[0];
  for (const [i, p] of record.prior.slice(0, 4).entries()) {
    if (p.games !== record.games - i - 1 || !score(p.score)) throw Error('Invalid prior');
    sum += p.score * weights[i + 1];
    total += weights[i + 1];
  }
  return sum / total;
}

export function response(previous, raw) {
  const delta = raw - previous.raw;
  const distance = Math.abs(delta);
  // Follow the raw target within a directional interval. A revision cannot
  // recover up to 12 points of lag on small moves, then damp large moves.
  const upper = Math.min(40, Math.max(distance / 2, Math.min(12, 4 * distance)));
  const lower = Math.min(upper, distance / 4);
  const toward = Math.sign(delta) * (raw - previous.value);
  const step = Math.min(upper, Math.max(lower, toward));
  return Math.max(180, Math.min(1500, previous.value + Math.sign(delta) * step));
}

export function advance(compact, prior) {
  const e = compact.idpProductionEvidenceV108;
  if (!e || e.schema !== 1 || e.sourceModel !== 'research-legacy-fixed-raw-v1' ||
      e.sourceBlob !== '83eecefba8dc8bb3ce0cf2e3bbfa04a65873b974' ||
      !Number.isFinite(Date.parse(e.generatedAt)) || !Number.isInteger(e.season) ||
      !Number.isInteger(e.completedWeek) || e.completedWeek < 1 || e.completedWeek > 18 ||
      typeof e.scoringKey !== 'string' || !Object.keys(e.records || {}).length ||
      e.season !== compact.currentSeason || e.completedWeek !== compact.completedWeek ||
      e.generatedAt !== compact.generatedAt || compact.weightPlan.mode !== 'in-season') {
    throw Error('Unverified compact identity');
  }
  if (prior && (prior.completedWeek + 1 !== e.completedWeek || prior.season !== e.season ||
      prior.scoringKey !== e.scoringKey || Date.parse(prior.generatedAt) >= Date.parse(e.generatedAt))) {
    throw Error('Discontinuous evidence');
  }
  const records = Object.create(null);
  for (const [id, r] of Object.entries(e.records)) {
    if (!score(r.raw) || !Number.isInteger(r.games) || r.games < 1 || !Array.isArray(r.prior) || r.prior.length > Math.min(4, r.games - 1)) throw Error('Invalid raw record');
    const old = prior?.records[id];
    const anchor = legacy(r);
    // The transition is between finalized weeks. Stat corrections can revise
    // games by more than one; consume the two verified endpoints only.
    const previous = old && r.prior.length ? {raw:old.raw,value:old.value} : null;
    const value = previous ? response(previous, r.raw) : anchor;
    records[id] = {raw:r.raw,games:r.games,legacy:anchor,value,previous};
  }
  return {season:e.season, completedWeek:e.completedWeek, generatedAt:e.generatedAt, scoringKey:e.scoringKey, records};
}
