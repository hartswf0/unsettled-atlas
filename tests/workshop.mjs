// Exercise the exact inline code shipped by Pages. No browser or packages required.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../workshop/index.html');
assert.match(read('../index.html'), /href="workshop\/"/);
assert.match(page, /id="offlineCopy"[^>]+href="\.\/index\.html"/);
const script = page.split('<script>')[1].split('</script>')[0];
const extract = (start, end) => {
  const i = script.indexOf(start), j = script.indexOf(end, i + 1);
  assert.ok(i >= 0 && j > i, 'Missing workshop section ' + start);
  return script.slice(i, j);
};
const parts = [
  extract('/* Experimental apparatus.', '// All paths below'),
  extract('const records=[', 'const storageKey='),
  'const book={edits:{}};',
  extract('const textOf=', 'function markWords('),
  '({ calculate, book, records, matchRecords })'
];
const {calculate, book, records, matchRecords} = runInNewContext(parts.join('\n'), {atob, performance, TextDecoder});
for (const order of ['ABB', 'BAB', 'BBA']) {
  for (const rule of ['first', 'most', 'three', 'omit', 'petition']) {
    const x = calculate(order, rule);
    const firstThree = x.events.slice(0,3);
    assert.equal(firstThree.map(e=>e.ask).join(''), order);
    assert.ok(firstThree.every(e=>e.end===10642 && e.dist===583));
    assert.equal(x.last.ask, 'B');
    const road = rule==='first' ? order[0] : rule==='most' ? 'B' : null;
    assert.equal(x.built, road);
    const [dist,gap] = road==='B' ? [1206,0] : road==='A' ? [2118,160] : [583,622];
    assert.equal(x.last.dist, dist);
    assert.equal(x.last.gap, gap);
    assert.equal(x.last.reached, road==='B');
    if (rule==='petition') assert.equal(firstThree.map(e=>e.recorded).join(''), order);
    if (rule==='omit') assert.ok(firstThree.every(e=>e.recorded===null));
  }
}
const find = (source, term) => Array.from(matchRecords(source,term),r=>r.id);
const vine = records.find(r=>r.id==='56197');
assert.equal(records.length, 4);
assert.deepEqual(find('catalog','residents'), [vine.id]);
assert.deepEqual(find('workshop','residents'), []);
book.edits[vine.id] = {status:'Revised',caption:vine.example};
assert.deepEqual(find('workshop','RESIDENTS'), [vine.id]);
book.edits[vine.id] = {status:'Withheld',caption:''};
assert.equal(find('workshop','').length, 3);
assert.deepEqual(find('catalog','residents'), [vine.id]);
delete book.edits[vine.id];
assert.equal(find('workshop','').length, 4);
console.log('Passed 15 route cases and archive search, revision, withholding and restoration.');
