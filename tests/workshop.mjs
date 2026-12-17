// Exercise the exact inline code shipped by Pages. No browser or packages required.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const map = read('../workshop/screening.html');
const page = read('../workshop/desk/index.html');
assert.match(read('../index.html'), /href="workshop\/"/);
assert.match(page, /id="offlineCopy"[^>]+href="\.\/index\.html"/);
const script = page.split('<script>')[1].split('</script>')[0];
const screen = map.split('<script>')[1].split('</script>')[0];
for(const source of [screen,script]) new Function(source);
const extract = (start, end, source=script) => {
  const i = source.indexOf(start), j = source.indexOf(end, i + 1);
  assert.ok(i >= 0 && j > i, 'Missing workshop section ' + start);
  return source.slice(i, j);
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

// Changes to the live film map and the desk must preserve the same research model.
for(const [start,end] of [
  ['/* Experimental apparatus.', '// All paths below'],
  ['const records=[', 'const storageKey='],
  ['const textOf=', 'function markWords(']
]){
  const stop=end==='function markWords('?'// Street plate.':end;
  assert.equal(extract(start,end).trim(),extract(start,stop,screen).trim());
}
assert.equal((script.match(/if\(clip&&/g)||[]).length,1);
assert.ok(page.includes('href="../" aria-label="Return to the film map"'));
assert.ok(map.includes('href="desk/"'));
assert.equal(screen.match(/const storageKey=([^;]+)/)[1],script.match(/const storageKey=([^;]+)/)[1]);
const spec = runInNewContext(extract('const reels=[','const clipVideos=',screen)+'({reels,footage,recordLink})');
assert.deepEqual(Array.from(spec.reels,r=>r.key),['56197-1','56197-2','02096','45420','55956']);
assert.equal(spec.reels.filter(r=>r.silent).length,1);
for(const r of spec.reels){
  const rec=records[r.row];
  assert.equal(rec.id,r.key.split('-')[0]);
  assert.equal(spec.recordLink(rec),'https://dlg.usg.edu/record/ugabma_wsbn_wsbn'+rec.id);
  assert.equal(spec.footage(r),'https://dlg.usg.edu/dlg_av/ugabma/wsbn/ugabma_wsbn_wsbn'+r.key+'.mp4');
  assert.ok(r.cue>0 && r.cue<30);
}
const ground = runInNewContext(extract('const GROUND =','function decode(',screen)+'GROUND');
for(const key of ['motorway','primary','secondary','water','rail'])assert.ok(ground.layers[key].length>60);
const geo=runInNewContext(extract('const pi=', 'const ink=',screen)+
  extract('const nodes=', 'const scene=',screen)+'({nodes,start,meters})');
assert.equal(geo.nodes.length,3);
const graph=runInNewContext(parts[0]+'apparatus().G',{atob,performance,TextDecoder});
const coords=calculate('ABB','first').coords;
for(const [i,n] of [10649,10642,10282,10633].entries()){
  for(const [dim,key] of ['nx','ny'].entries()){
    assert.ok(Math.abs((graph[key][n]-geo.start[dim])*geo.meters-coords[i][dim])<.1);
  }
}
for (const m of screen.matchAll(/\$\('([A-Za-z0-9]+)'\)/g)) assert.ok(map.includes('id="'+m[1]+'"'),m[1]);
assert.ok(!map.includes('127.0.0.1') && !map.includes('<iframe'));
console.log('Passed all 15 routes, shared search and edits, five film sources, geography and map-to-desk checks.');
