module.exports = {
  name: 'csv-parse/sync typed []',
  repo: 'https://csv.js.org/parse/',
  repo: 'https://github.com/adaltas/node-csv/tree/master/packages/csv-parse/',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const csvParse = await import('csv-parse/sync');

    if (typing === 'native')
      return csvStr => csvParse.parse(csvStr, { cast: true, castDate: true });

    const { sample, fieldCast, infer } = require('../../lib/cast.cjs');
    return csvStr => csvParse.parse(csvStr, {
      cast: fieldCast(csvParse.parse(sample(csvStr)), casts => (v, ctx) => (casts[ctx.index] ?? infer)(v)),
    });
  }
};