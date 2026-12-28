import test from 'node:test';
import assert from 'node:assert/strict';
import {auditHistoricalTradePrices as audit} from '../fleeced-historical-trade-price-audit-v1.mjs';
// Reduced real archive records, not synthetic trade values. Source paths retained.
const entries=[
  {
    "trade": {
      "id": "1430709711233118208",
      "created": "2026-11-23T21:47:09.001Z",
      "season": 2026,
      "sides": [
        {
          "roster_id": "4",
          "player_ids": [
            "7600"
          ],
          "picks": [
            {
              "season": "2028",
              "round": 2,
              "original_roster_id": "7"
            }
          ]
        },
        {
          "roster_id": "10",
          "player_ids": [
            "8210"
          ],
          "picks": [
            {
              "season": "2029",
              "round": 2,
              "original_roster_id": "4"
            }
          ]
        }
      ]
    },
    "snapshot": {
      "t": "2026-11-23T20:36:03.071Z",
      "valuation_model": "idp-v101-verified-role-growth-v100-source-free-lineage",
      "rows": [
        {
          "id": "8210",
          "value": 3412
        },
        {
          "id": "7600",
          "value": 2822
        }
      ],
      "picks": [
        {
          "id": "pick-2028-2-7",
          "value": 1490
        },
        {
          "id": "pick-2029-2-4",
          "value": 1370
        }
      ]
    },
    "archivePath": "value-history/snapshots/2026/11/2026-11-23T20-36-03-071Z.json",
    "waiverBudget": []
  },
  {
    "trade": {
      "id": "1430938298334838784",
      "created": "2026-11-24T15:11:27.761Z",
      "season": 2026,
      "sides": [
        {
          "roster_id": "4",
          "player_ids": [
            "13270"
          ],
          "picks": []
        },
        {
          "roster_id": "15",
          "player_ids": [],
          "picks": [
            {
              "season": "2028",
              "round": 2,
              "original_roster_id": "4"
            }
          ]
        }
      ]
    },
    "snapshot": {
      "t": "2026-11-23T20:36:03.071Z",
      "valuation_model": "idp-v101-verified-role-growth-v100-source-free-lineage",
      "rows": [
        {
          "id": "13270",
          "value": 1340
        }
      ],
      "picks": [
        {
          "id": "pick-2028-2-4",
          "value": 1370
        }
      ]
    },
    "archivePath": "value-history/snapshots/2026/11/2026-11-23T20-36-03-071Z.json",
    "waiverBudget": []
  },
  {
    "trade": {
      "id": "1432824877965914112",
      "created": "2026-11-29T17:53:59.196Z",
      "season": 2026,
      "sides": [
        {
          "roster_id": "2",
          "player_ids": [
            "7527"
          ],
          "picks": []
        },
        {
          "roster_id": "14",
          "player_ids": [
            "96"
          ],
          "picks": [
            {
              "season": "2029",
              "round": 2,
              "original_roster_id": "5"
            }
          ]
        }
      ]
    },
    "snapshot": {
      "t": "2026-11-29T17:49:02.261Z",
      "valuation_model": "idp-v101-verified-role-growth-v100-source-free-lineage",
      "rows": [
        {
          "id": "96",
          "value": 2722
        },
        {
          "id": "7527",
          "value": 2501
        }
      ],
      "picks": [
        {
          "id": "pick-2029-2-5",
          "value": 995
        }
      ]
    },
    "archivePath": "value-history/snapshots/2026/11/2026-11-29T17-49-02-261Z.json",
    "waiverBudget": []
  },
  {
    "trade": {
      "id": "1432990997075202048",
      "created": "2026-11-30T04:56:38.759Z",
      "season": 2026,
      "sides": [
        {
          "roster_id": "5",
          "player_ids": [
            "9224"
          ],
          "picks": [
            {
              "season": "2027",
              "round": 3,
              "original_roster_id": "11"
            },
            {
              "season": "2027",
              "round": 3,
              "original_roster_id": "12"
            }
          ]
        },
        {
          "roster_id": "10",
          "player_ids": [
            "13286",
            "13394"
          ],
          "picks": [
            {
              "season": "2027",
              "round": 2,
              "original_roster_id": "22"
            },
            {
              "season": "2029",
              "round": 2,
              "original_roster_id": "28"
            }
          ]
        }
      ]
    },
    "snapshot": {
      "t": "2026-11-30T02:58:38.961Z",
      "valuation_model": "idp-v101-verified-role-growth-v100-source-free-lineage",
      "rows": [
        {
          "id": "9224",
          "value": 6132
        },
        {
          "id": "13286",
          "value": 5124
        },
        {
          "id": "13394",
          "value": 1849
        }
      ],
      "picks": [
        {
          "id": "pick-2027-2-22",
          "value": 965
        },
        {
          "id": "pick-2027-3-11",
          "value": 575
        },
        {
          "id": "pick-2027-3-12",
          "value": 390
        },
        {
          "id": "pick-2029-2-28",
          "value": 915
        }
      ]
    },
    "archivePath": "value-history/snapshots/2026/11/2026-11-30T02-58-38-961Z.json",
    "waiverBudget": []
  },
  {
    "trade": {
      "id": "1434008372104933376",
      "created": "2026-12-03T04:12:51.160Z",
      "season": 2026,
      "sides": [
        {
          "roster_id": "5",
          "player_ids": [
            "11577"
          ],
          "picks": [
            {
              "season": "2029",
              "round": 3,
              "original_roster_id": "27"
            }
          ]
        },
        {
          "roster_id": "27",
          "player_ids": [],
          "picks": [
            {
              "season": "2027",
              "round": 3,
              "original_roster_id": "12"
            },
            {
              "season": "2029",
              "round": 3,
              "original_roster_id": "2"
            }
          ]
        }
      ]
    },
    "snapshot": {
      "t": "2026-12-02T22:06:28.044Z",
      "valuation_model": "idp-v101-verified-role-growth-v100-source-free-lineage",
      "rows": [
        {
          "id": "11577",
          "value": 1801
        }
      ],
      "picks": [
        {
          "id": "pick-2027-3-12",
          "value": 340
        },
        {
          "id": "pick-2029-3-2",
          "value": 180
        },
        {
          "id": "pick-2029-3-27",
          "value": 195
        }
      ]
    },
    "archivePath": "value-history/snapshots/2026/12/2026-12-02T22-06-28-044Z.json",
    "waiverBudget": []
  },
  {
    "trade": {
      "id": "1434377384873693193",
      "created": "2026-12-04T00:39:19.592Z",
      "season": 2026,
      "sides": [
        {
          "roster_id": "22",
          "player_ids": [
            "6801"
          ],
          "picks": [
            {
              "season": "2029",
              "round": 3,
              "original_roster_id": "26"
            }
          ]
        },
        {
          "roster_id": "26",
          "player_ids": [
            "7611",
            "10236"
          ],
          "picks": [
            {
              "season": "2027",
              "round": 2,
              "original_roster_id": "15"
            },
            {
              "season": "2027",
              "round": 3,
              "original_roster_id": "26"
            },
            {
              "season": "2028",
              "round": 2,
              "original_roster_id": "26"
            },
            {
              "season": "2027",
              "round": 3,
              "original_roster_id": "4"
            }
          ]
        }
      ]
    },
    "snapshot": {
      "t": "2026-12-03T21:51:03.061Z",
      "valuation_model": "idp-v101-verified-role-growth-v100-source-free-lineage",
      "rows": [
        {
          "id": "6801",
          "value": 6580
        },
        {
          "id": "10236",
          "value": 4803
        },
        {
          "id": "7611",
          "value": 4305
        }
      ],
      "picks": [
        {
          "id": "pick-2027-2-15",
          "value": 1930
        },
        {
          "id": "pick-2027-3-26",
          "value": 390
        },
        {
          "id": "pick-2027-3-4",
          "value": 490
        },
        {
          "id": "pick-2028-2-26",
          "value": 1070
        },
        {
          "id": "pick-2029-3-26",
          "value": 300
        }
      ]
    },
    "archivePath": "value-history/snapshots/2026/12/2026-12-03T21-51-03-061Z.json",
    "waiverBudget": []
  }
];
test('six eligible archived trades allocate all 28 actual asset occurrences',()=>{const r=audit(entries);assert.equal(r.counts.trades,6);assert.equal(r.counts.allocated,6);assert.equal(r.counts.assets,28);assert.equal(r.counts.verifiedPrices,28);assert.deepEqual(r.counts.reasons,{});});
test('actual archived package allocations reconcile each opposing side',()=>{const r=audit(entries);for(const entry of entries){const a=r.results.find(x=>x.transactionId===entry.trade.id);assert.equal(a.status,'allocated');for(const side of entry.trade.sides){const acquired=a.allocations.filter(x=>x.acquiringRosterId===side.roster_id);const surrendered=a.allocations.filter(x=>x.surrenderingRosterId===side.roster_id);assert.equal(acquired.reduce((n,x)=>n+x.allocatedCost,0),surrendered.reduce((n,x)=>n+x.originalValue,0));}}});
test('real archive has three exact allocations and no supported comparable adjustment',()=>{const all=audit(entries).results.flatMap(x=>x.allocations);assert.equal(all.filter(x=>x.method==='exact-package').length,3);assert.equal(all.filter(x=>x.method==='proportional').length,25);assert.equal(all.filter(x=>x.comparableUsed).length,0);});
test('real archive allocations independent of input order',()=>{assert.deepEqual(audit(entries),audit(entries.slice().reverse()));});
