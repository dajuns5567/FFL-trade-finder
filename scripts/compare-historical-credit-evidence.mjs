import {readFileSync} from 'node:fs';
function read(path){const lines=readFileSync(path,'utf8').split('\n').filter(l=>l.startsWith('CREDIT_EVIDENCE '));if(lines.length!==1)throw Error('Missing or duplicate credit evidence');return JSON.parse(lines[0].slice(16));}
function index(rows){const m=new Map();for(const c of rows){const k=JSON.stringify([c.season,c.week,c.playerId]);if(m.has(k)||!Number.isFinite(c.points)||!c.transactionId||!c.rosterId)throw Error('Invalid credit');m.set(k,c);}return m;}
const a=index(read(process.argv[2])),b=index(read(process.argv[3]));
const lost=[],changed=[],added=[];
for(const [k,c] of a){const d=b.get(k);if(!d)lost.push(c);else if(c.transactionId!==d.transactionId||c.rosterId!==d.rosterId||Math.abs(c.points-d.points)>0.000001)changed.push({before:c,after:d});}
for(const [k,c] of b)if(!a.has(k))added.push(c);
const points=added.reduce((n,c)=>n+c.points,0);
const pass=!lost.length&&!changed.length&&a.size===3080&&b.size===3160&&added.length===80&&Math.abs(points-880.13)<0.000001;
console.log(JSON.stringify({baseline:a.size,expanded:b.size,lost:lost.length,changed:changed.length,added:added.length,addedPoints:points,verdict:pass?'CREDIT_IDENTITY_COMPARISON_PASS':'CREDIT_IDENTITY_COMPARISON_BLOCKED',lostDetails:lost,changedDetails:changed,franchiseContinuityVerified:false}));
if(!pass)process.exitCode=1;
