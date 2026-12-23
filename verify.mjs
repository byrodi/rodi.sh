import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import './engine/web/feed.js';
import './engine/web/system.js';

const feed = UniverseFeed.parse(await readFile('dist/universe.json', 'utf8'));
assert.equal(feed.profile.name, 'Rodion Masalov');
assert.ok(feed.projects.length, 'Refusing to publish an empty system');
for (const project of feed.projects) {
  assert.equal(project.url, 'https://github.com/byrodi/' + project.id);
  for (const field of ['downloads', 'pulls', 'releases', 'stars', 'forks'])
    assert.ok(Number.isSafeInteger(project[field]), 'Missing ' + field + ' on ' + project.id);
  assert.equal(
    project.sources.reduce((n, s) => n + s.count, 0),
    project.downloads,
  );
  assert.equal(new Set(project.sources.map((s) => s.label)).size, project.sources.length);
  assert.ok(Number.isFinite(Orbits.model(project).radius));
}
const files = await readdir('dist');
assert.ok(files.includes('index.html') && files.includes('LICENSE.txt'));
assert.ok(!files.some((s) => s.startsWith('.') || s.endsWith('.mjs')));
console.log('Verified ' + feed.projects.length + ' public projects.');
