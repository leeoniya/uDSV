module.exports = {
  name: 'hucre/csv typed []',
  repo: 'https://github.com/productdevbook/hucre',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const { parseCsv } = await import('hucre/csv');

    if (typing === 'native')
      return csvStr => parseCsv(csvStr, { typeInference: true });

    const { sample, fieldCast, infer } = require('../../lib/cast.cjs');
    return csvStr => {
      const rows = parseCsv(sample(csvStr), { typeInference: false });
      return parseCsv(csvStr, {
        typeInference: false,
        transformValue: fieldCast(rows, casts => (v, key, row, col) => (casts[col] ?? infer)(v)),
      });
    };
  },
};
