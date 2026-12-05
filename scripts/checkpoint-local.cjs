/* Local-only recovery checkpoint. Run after committing the intended work. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const destination = process.argv[2];
if (!destination || !path.isAbsolute(destination)) throw Error('Usage: node scripts/checkpoint-local.cjs <absolute-folder-outside-repository>');
const out = path.resolve(destination);
if (out === root || out.startsWith(root + path.sep)) throw Error('Keep recovery files outside the website repository.');
if (git(['status', '--porcelain'])) throw Error('Commit the intended work locally first; dirty or untracked files are not backed up by a Git bundle.');
const branch = git(['symbolic-ref', '--short', 'HEAD']);
const ref = 'refs/heads/' + branch;
const head = git(['rev-parse', 'HEAD']);
fs.mkdirSync(out, { recursive: true });
const bundle = path.join(out, 'current.bundle');
const receipt = path.join(out, 'current.json');
if (fs.existsSync(bundle) && fs.existsSync(receipt) && JSON.parse(fs.readFileSync(receipt, 'utf8')).commit === head) {
  git(['bundle', 'verify', bundle]);
  console.log('Existing checkpoint verified: ' + head);
  process.exit(0);
}
const next = path.join(out, 'current.next.bundle');
git(['bundle', 'create', next, ref]);
git(['bundle', 'verify', next]);
const listed = git(['bundle', 'list-heads', next, ref]);
if (!listed.startsWith(head + ' ')) throw Error('Bundle does not contain the expected branch head.');
fs.renameSync(next, bundle);
const metadata = { createdAt: new Date().toISOString(), branch, commit: head, scope: 'Committed website branch and history; excludes browser state and external service settings' };
fs.writeFileSync(receipt, JSON.stringify(metadata, null, 2) + '\n');
console.log('Created recoverable local checkpoint: ' + bundle + '\nCommit: ' + head);
