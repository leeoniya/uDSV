const { sample, fieldCast } = require('../../lib/cast.cjs');

module.exports = {
  name: 'csv-parser (neat-csv) typed {}',
  repo: 'https://github.com/mafintosh/csv-parser',
  repo: 'https://github.com/sindresorhus/neat-csv', // wrapper for https://github.com/mafintosh/csv-parser
  typing: ['custom'],
  load: async () => {
    const { default: neatCsv } = await import('neat-csv');

    return async csvStr => {
      const rows = await neatCsv(sample(csvStr), { headers: false });
      const cast = fieldCast(rows.map(Object.values));
      return neatCsv(csvStr, {
        strict: true,
        mapValues: ({ index, value }) => cast(value, index),
      });
    };
  },
};