// Draft for qualified offline fixture execution only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composePostseasonRosterColumn} from '../netlify/functions/lib/inquirer-postseason-roster-column.mjs';
import {inspectCanonicalArchive} from '../netlify/functions/lib/inquirer-legacy-history.mjs';
import {INQUIRER_TEAM_DESKS, INQUIRER_RECAP_BEATS} from '../netlify/functions/inquirer-format-contract.mjs';

function edition(week) {
  const teams = Array.from({length:32}, (_, index) => {
    const id = index + 1;
    const team = {
      roster_id:id, team_name:'Fixture team ' + id,
      playoff_context:{championship_matchup:false, eliminated:true, eliminated_week:14},
      league_context:{record:{wins:7, losses:6, ties:0}},
      inquirer_article:{
        reporter:{id:'reporter-' + Math.floor(index / 8)},
        sections:INQUIRER_TEAM_DESKS.filter(kind => kind !== 'players')
          .map(kind => ({kind, heading:'Fixture ' + kind, paragraphs:[]}))
      }
    };
    return composePostseasonRosterColumn(team,{week});
  });
  return {
    available:true, season:2026, week, published_locked:true,
    inquirer_version:31, editorial_revision:113,
    editorial_generation:{engine:'v31-forward'},
    teams,
    league_overview:{
      headline:'Fixture recap',
      sections:[{blocks:INQUIRER_RECAP_BEATS.map(kind => ({kind}))},{},{},{}]
    }
  };
}

for (const week of [14,15,16,17]) {
  test('archive reader recognizes repaired eight-desk structure in Week ' + week, () => {
    const candidate = edition(week);
    assert.equal(inspectCanonicalArchive(candidate,2026,week).ok,true);
    const unlocked = {...candidate,published_locked:false};
    assert.equal(inspectCanonicalArchive(unlocked,2026,week).ok,false);
    for (const kind of ['unknown','lede']) {
      const invalid = structuredClone(candidate);
      invalid.teams[0].inquirer_article.sections.find(desk => desk.kind === 'players').kind = kind;
      const verdict = inspectCanonicalArchive(invalid,2026,week);
      assert.equal(verdict.ok,false);
      assert(verdict.issues.some(issue => issue.includes('eight editorial desks')));
    }
  });
}
// This synthetic fixture exercises only canonical reader structure.
// It supplies no completed games, publication eligibility or full editorial verdict.
