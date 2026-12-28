import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const script = fileURLToPath(new URL('../scripts/engineering-inventory.mjs', import.meta.url));
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'ffl-inventory-'));
  t.after(() => rmSync(cwd, {recursive:true, force:true}));
  const git = (...args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trim();
  git('init','-q');
  const put = (path, content) => { mkdirSync(dirname(join(cwd,path)), {recursive:true}); writeFileSync(join(cwd,path),content); };
  for (const path of ['trade-v1.js','trade-v2.js']) put(path,'same');
  put('trade-v3.js','different');
  put('with space.css','style');
  put('tests/check.test.mjs','test');
  put('.github/workflows/check.yml','workflow');
  put('netlify/functions/api.mjs','api');
  put('data/history.json','history');
  git('add','.'); git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture');
  const head = git('rev-parse','HEAD');
  put('trade-v1.js','local change'); put('untracked.js','untracked');
  const run = (...args) => spawnSync(process.execPath,[script,...args],{cwd,encoding:'utf8'});
  return {head,git,run};
}
test('reports immutable tracked tree, exact duplicate candidates and version families without touching local changes', t => {
  const {head,git,run} = fixture(t);
  const before = git('status','--porcelain');
  const result = run(head);
  assert.equal(result.status,0,result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.commit,head);
  assert.equal(report.trackedEntries,8);
  assert.deepEqual(report.browserCandidates,['trade-v1.js','trade-v2.js','trade-v3.js','with space.css']);
  assert.deepEqual(report.duplicateBrowserCandidates,[['trade-v1.js','trade-v2.js']]);
  assert.deepEqual(report.versionFamilies,{'trade.js':['trade-v1.js','trade-v2.js','trade-v3.js']});
  assert.deepEqual(report.tests,['tests/check.test.mjs']);
  assert.deepEqual(report.workflows,['.github/workflows/check.yml']);
  assert.deepEqual(report.functions,['netlify/functions/api.mjs']);
  assert.equal(git('status','--porcelain'),before);
  assert.equal(run(head).stdout,result.stdout);
});
test('rejects unknown revisions and unexpected arguments without reporting success', t => {
  const {run} = fixture(t);
  for (const args of [['not-a-real-revision'],['HEAD','HEAD'],['--help']]) {
    const result = run(...args);
    assert.notEqual(result.status,0);
    assert.equal(result.stdout,'');
  }
});
