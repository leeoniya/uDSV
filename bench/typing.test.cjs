const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const { infer, sample, selectCast, columnCasts, fieldCast, byName } = require('./lib/cast.cjs');

const csv = `id,num,yes,no,empty,date,time,obj,arr,note
1,"2.5","TRUE","false",,"2024-01-03",2023-01-03T01:23:34Z,"{""x"":1}","[1,2]","text,more"
2,42,true,FALSE,,2022-12-01,2024-02-03T01:23:45.000Z,{},[],word`;

const expected = [
  [1, 2.5, true, false, null, new Date('2024-01-03'), new Date('2023-01-03T01:23:34Z'), { x: 1 }, [1, 2], 'text,more'],
  [2, 42, true, false, null, new Date('2022-12-01'), new Date('2024-02-03T01:23:45.000Z'), {}, [], 'word'],
];

function dataRows(result) {
  if (result._isCols)
    return Array.from(result[0], (_, i) => result.map(col => col[i]));

  const rows = result[0][0] === 'id' ? result.slice(1) : result;
  return rows.map(row => Array.isArray(row) ? row : Object.values(row));
}

for (const file of readdirSync(`${__dirname}/non-streaming/typed`)) {
  if (!file.endsWith('.cjs'))
    continue;

  const adapter = require(`./non-streaming/typed/${file}`);
  if (!adapter.typing?.includes('custom'))
    continue;

  test(`${adapter.name} custom conversion`, async () => {
    const parse = await adapter.load('custom');
    // Achilles needs a final newline. Other parsers can treat it as another row.
    const input = file === 'achilles-csv-parser.cjs' ? csv + '\n' : csv;
    assert.deepEqual(dataRows(await parse(input)), expected);

    const drift = 'id,b,c,d,e,f\n' + '1,TRUE,{},{},2024-01-03,word\n'.repeat(10) + '[],2021-02-03,42,{bad,TRUE,{}\n';
    assert.deepEqual(dataRows(await parse(drift))[10], [[], new Date('2021-02-03'), 42, '{bad', true, {}]);
  });
}

test('specialized casts preserve scalar conversion when later values change type', () => {
  const values = ['', ' ', '00601', ' 0 ', '-0', '-1.2e3', 'Infinity', 'TRUE', '2024-01-03', '2024-13-01', '{}', '[bad', '{bad', 'text'];
  const types = [null, ' ', 601, 0, -0, -1200, 'Infinity', true, new Date('2024-01-03'), '2024-13-01', {}, '[bad', '{bad', 'text'];
  assert.deepEqual(values.map(infer), types);
  const casts = columnCasts([['n', 'b', 'd', 'j'], ['12', 'FALSE', '2023-10-01', '{}'], ['0', 'true', '', '[]']]);
  assert.equal(new Set([infer, ...casts]).size, 5);
  for (const cast of casts)
    assert.deepEqual(values.map(cast), types);
});

test('mixed and unknown columns use scalar inference, uniform fields skip dispatch', () => {
  assert.equal(selectCast(['', '12', 'word']), infer);
  assert.equal(selectCast(['true', '0']), infer);
  assert.equal(selectCast([null, '']), infer);
  assert.equal(fieldCast([]), infer);
  const cast = fieldCast([['a', 'b'], ['1', ''], ['2', '3']]);
  assert.equal(cast, selectCast(['42']));
  assert.equal(cast('FALSE'), false);
});

test('named callbacks handle inherited property names and unseen columns', () => {
  const cast = fieldCast([['__proto__', 'n'], ['true', '42']], byName);
  assert.equal(cast('FALSE', '__proto__'), false);
  assert.equal(cast('123', 'constructor'), 123);
  assert.deepEqual(cast('[]', 'other'), []);
});

test('the sample contains the header and ten complete records, including quoted newlines', () => {
  const prefix = 'id,"notes\r\ncontinued"\r\n' + '1,"a ""quote""\nb"\r\n'.repeat(10);
  assert.equal(sample(prefix + '2,tail'), prefix);
  assert.equal(sample('id,n\n1,2'), 'id,n\n1,2');
});

for (const name of ['supacsv-arrs', 'arquero', 'comma-separated-values']) {
  test(`${name} samples each input and handles long headers and mixed columns`, async () => {
    const parse = await require(`./non-streaming/typed/${name}.cjs`).load('custom');
    await parse('id,n\n1,2');
    const input = `id,"${'x'.repeat(17000)}",b,c,d\n1,2,3,4,5\n,2024-01-03,{},word,`;
    assert.deepEqual(dataRows(await parse(input)), [
      [1, 2, 3, 4, 5],
      [null, new Date('2024-01-03'), {}, 'word', null],
    ]);
  });
}

test('Supacsv native casting skips quoted cells, custom is the direct default', async () => {
  const adapter = require('./non-streaming/typed/supacsv-arrs.cjs');
  const native = await adapter.load('native');
  const custom = await adapter.load();
  const input = 'id,flag\n"00601","TRUE"';
  assert.deepEqual(dataRows(await native(input)), [['00601', 'TRUE']]);
  assert.deepEqual(dataRows(await custom(input)), [[601, true]]);
});

test('csv-js restores the native resolver and untyped settings', async () => {
  const adapter = require('./non-streaming/typed/csv-js.cjs');
  const untyped = await require('./non-streaming/untyped/csv-js.cjs').load();
  const custom = await adapter.load('custom');
  const native = await adapter.load();
  const input = 'id,date\n1,2024-01-03';
  assert.deepEqual(dataRows(await custom(input)), [[1, new Date('2024-01-03')]]);
  assert.deepEqual(dataRows(await native(input)), [[1, '2024-01-03']]);
  assert.deepEqual(dataRows(await untyped(input)), [['1', '2024-01-03']]);
});

function runOne(name, typing) {
  // Older runners look up the filename in expected.json even with --verify=0.
  const dir = mkdtempSync(join(tmpdir(), 'udsv-'));
  const data = join(dir, 'litmus_strings.csv');
  try {
    writeFileSync(data, csv + '\n');
    return JSON.parse(execFileSync(process.execPath, [
      './bench/runone.cjs', `--parser=./non-streaming/typed/${name}.cjs`, `--typing=${typing}`,
      `--data=${data}`, '--cycles=1', '--verify=0',
    ], { cwd: join(__dirname, '..'), stdio: 'pipe', encoding: 'utf8', timeout: 35000 }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('runone selects the requested mode and rejects unsupported combinations', () => {
  assert.equal(runOne('supacsv-arrs', 'native').types.includes('null'), false);
  assert.equal(runOne('supacsv-arrs', 'custom').types.includes('null'), true);
  assert.match(runOne('uDSV-arrs', 'custom').error, /does not support/);
  assert.match(runOne('csv-rex', 'native').error, /does not support/);
});

test('dekkai finishes worker startup in a standalone benchmark process', () => {
  const result = runOne('dekkai', 'native');
  assert.equal(result.error, null);
  assert.ok(result.rows > 0);
});

test('SheetJS native dates use UTC and empty fields are null', async () => {
  const parse = await require('./non-streaming/typed/SheetJS.cjs').load();
  const rows = await parse('id,time,empty\n1,2015-12-22T18:45:11.000Z,\n');
  assert.deepEqual(dataRows(rows), [[1, new Date('2015-12-22T18:45:11.000Z'), null]]);
});
