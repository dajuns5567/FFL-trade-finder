// Offline adapter for an explicitly ordered chain of immutable compact files.
// Prints one extended compact on stdout. Source snapshots are read-only.
import {readFileSync} from 'node:fs';
import {advance} from './response.mjs';
const paths = process.argv.slice(2);
if (!paths.length) throw Error('Expected at least the cutover compact');
let source, evidence;
for (const path of paths) {
  source = JSON.parse(readFileSync(path));
  evidence = advance(source, evidence);
}
process.stdout.write(JSON.stringify({...source, idpDirectionalEvidence:evidence}));
