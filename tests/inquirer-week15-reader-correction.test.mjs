import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {githubPublishedInquirerEdition} from '../netlify/functions/lib/inquirer-github-published.mjs';
import {WEEK15_SOURCE_SHA,correctWeek15ReaderEdition} from '../netlify/functions/lib/inquirer-week15-editorial-correction.mjs';

const sha=raw=>createHash('sha256').update(raw).digest('hex');
const wc=paragraphs=>paragraphs.join(' ').trim().split(/\s+/).length;
const root=process.env.INQUIRER_GITHUB_ARCHIVE_ROOT;
test('actual published Week 15 reader changes prose only and rejects digest mismatches',async()=>{
 assert(root,'The read-only published archive checkout is mandatory');
 const indexRaw=await readFile(path.join(root,'forward/index.json'));
 const index=JSON.parse(indexRaw),row=index.reports.find(r=>Number(r.week)===15);
 assert.equal(row.sha256,WEEK15_SOURCE_SHA);
 const raw=await readFile(path.join(root,row.path));
 assert.equal(sha(raw),WEEK15_SOURCE_SHA);
 const original=JSON.parse(raw);
 const fetcher=async url=>new Response(url.endsWith('forward/index.json')?indexRaw:
  await readFile(path.join(root,'forward',url.split('/forward/').at(-1))));
 const corrected=await githubPublishedInquirerEdition(2026,15,fetcher);
 assert.equal(corrected.reader_editorial_correction.id,'2026-week15-reader-r4');
 assert.equal(corrected.reader_editorial_correction.source_sha256,WEEK15_SOURCE_SHA);
 assert.equal(corrected.teams.length,32);
 const facts=edition=>{
  const copy=structuredClone(edition);
  delete copy.reader_editorial_correction;
  const o=copy.league_overview;
  delete o.deck;delete o.paragraphs;
  for(const s of o.sections){delete s.paragraphs;for(const b of s.blocks||[])delete b.paragraphs}
  for(const t of o.hot_takes)delete t.take;
  for(const t of copy.teams){
   delete t.inquirer_article.paragraphs;
   for(const s of t.inquirer_article.sections)delete s.paragraphs;
  }
  return copy;
 };
 assert.deepEqual(facts(corrected),facts(original));
 for(const [i,t] of corrected.teams.entries()){
  const a=t.inquirer_article,b=original.teams[i].inquirer_article;
  assert.equal(a.sections.length,8);
  assert.deepEqual(a.paragraphs,a.sections.flatMap(s=>s.paragraphs));
  assert(wc(a.paragraphs)>=300,'Minimum depth: '+t.team_name);
  assert(wc(a.paragraphs)>=Math.floor(wc(b.paragraphs)*.85),'Original depth: '+t.team_name);
  assert.notDeepEqual(a.paragraphs,b.paragraphs);
  assert.doesNotMatch(a.paragraphs.join(' '),/next opponent.*(?:0-0|unranked)|The Next Opponent|next starting lineup/i);
 }
 const rams=corrected.teams.find(t=>String(t.roster_id)==='30');
 assert.match(rams.inquirer_article.sections.find(s=>s.kind==='outlook').paragraphs.join(' '),/7–6/);
 assert.equal(corrected.league_overview.sections.length,5);
 assert.equal(corrected.league_overview.sections[0].blocks.length,6);
 assert.equal(corrected.league_overview.hot_takes.length,5);
 assert(wc(corrected.league_overview.paragraphs)>=wc(original.league_overview.paragraphs)*.95);
 assert.deepEqual(corrected.league_overview.paragraphs,corrected.league_overview.sections.flatMap(s=>s.paragraphs));
 const prior=await githubPublishedInquirerEdition(2026,14,fetcher);
 const priorRow=index.reports.find(r=>Number(r.week)===14);
 assert.deepEqual(prior,JSON.parse(await readFile(path.join(root,priorRow.path))));
 // Byte tampering must fail in the reader before any presentation correction.
 await assert.rejects(githubPublishedInquirerEdition(2026,15,async url=>new Response(
  url.endsWith('forward/index.json')?indexRaw:Buffer.concat([raw,Buffer.from(' ')]))),/digest mismatch/);
 const alteredIndex=structuredClone(index),alteredRaw=Buffer.concat([raw,Buffer.from(' ')]);
 alteredIndex.reports.find(r=>Number(r.week)===15).sha256=sha(alteredRaw);
 assert.deepEqual(await githubPublishedInquirerEdition(2026,15,async url=>new Response(
  url.endsWith('forward/index.json')?JSON.stringify(alteredIndex):alteredRaw)),original);
 assert.deepEqual(original,JSON.parse(raw),'input edition must remain unchanged');
 assert.deepEqual(await readFile(path.join(root,row.path)),raw);
 assert.deepEqual(await readFile(path.join(root,'forward/index.json')),indexRaw);
 assert.equal(correctWeek15ReaderEdition(original,'0'.repeat(64)),original);
});
