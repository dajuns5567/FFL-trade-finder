import test from 'node:test';
import assert from 'node:assert/strict';
import {runWorkflow, renderReport, publicTimeline} from '../tools/agent-studio/workflow.mjs';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQIHWP4DwABAQEAG7buVgAAAABJRU5ErkJggg==','base64');

test('records ordered start and completion actions, actor, timing and screenshot evidence', async () => {
  const snapshots=[];
  const result=await runWorkflow([
    {label:'Load test fixture',run:async()=>png},
    {label:'Assert result',run:async()=>{}}
  ],async()=>{},s=>snapshots.push({status:s.status,count:s.events.length}));
  assert.equal(result.status,'passed');
  assert.deepEqual(result.events.map(e=>[e.action,e.status]),[
    ['Load test fixture','running'],['Load test fixture','passed'],
    ['Assert result','running'],['Assert result','passed'],
    ['Close browser','running'],['Close browser','passed']
  ]);
  assert.deepEqual(result.events.map(e=>e.sequence),[1,2,3,4,5,6]);
  assert.ok(result.events.every(e=>e.actor==='Workflow runner' && Number.isFinite(Date.parse(e.at))));
  assert.ok(result.events.filter(e=>e.status==='passed').every(e=>e.durationMs>=0));
  assert.equal(result.events[1].image, png);
  assert.equal(snapshots.at(-1).status,'passed');
  assert.ok(snapshots.slice(0,-1).every(s=>s.status==='running'));
  const timeline=publicTimeline(result);
  assert.equal(timeline.events[1].screenshotBytes,png.length);
  assert.ok(!JSON.stringify(timeline).includes('iVBOR'));
  assert.match(renderReport(result),/data:image\/png;base64,/);
});

test('failed assertion stops subsequent actions and still closes browser', async () => {
  let next=false,closed=false;
  const result=await runWorkflow([
    {label:'Assert expected text',run:async()=>{throw Error('private error text')}},
    {label:'Must not execute',run:async()=>{next=true}}
  ],async()=>{closed=true});
  assert.equal(result.status,'failed');
  assert.equal(next,false); assert.equal(closed,true);
  assert.deepEqual(result.events.map(e=>e.status),['running','failed','running','passed']);
  assert.ok(!JSON.stringify(publicTimeline(result)).includes('private error text'));
});

test('failed browser cleanup prevents success', async () => {
  const result=await runWorkflow([{label:'Check',run:async()=>{}}],async()=>{throw Error('cleanup failed')});
  assert.equal(result.status,'failed');
  assert.equal(result.events.at(-1).action,'Close browser');
  assert.equal(result.events.at(-1).status,'failed');
});

test('invalid screenshot evidence fails the step', async () => {
  const result=await runWorkflow([{label:'Screenshot',run:async()=>Buffer.from('not PNG')}],async()=>{});
  assert.equal(result.status,'failed');
  assert.ok(!result.events.some(e=>e.image));
});

test('report escapes action text and refreshes only while running', async () => {
  let running;
  const result=await runWorkflow([{label:'<script>alert(1)</script>',run:async()=>{}}],async()=>{},s=>{if(s.status==='running')running=renderReport(s)});
  const html=renderReport(result);
  assert.ok(!html.includes('<script>'));
  assert.match(html,/&lt;script&gt;/);
  assert.match(running,/http-equiv="refresh"/);
  assert.doesNotMatch(html,/http-equiv="refresh"/);
  assert.match(html,/Content-Security-Policy/);
});

test('reporting failure still attempts cleanup and does not report success',async()=>{
  let closed=false;
  await assert.rejects(runWorkflow([{label:'Start',run:async()=>{}}],async()=>{closed=true},()=>{throw Error('disk unavailable')}),/disk unavailable/);
  assert.equal(closed,true);
});
