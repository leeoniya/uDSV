module.exports = {
  name: '@vanillaes/csv typed []',
  repo: 'https://github.com/vanillaes/csv',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const CSV = await import('@vanillaes/csv');

    if (typing === 'native')
      return csvStr => CSV.parse(csvStr, { typed: true });

    const { sample, fieldCast, infer } = require('../../lib/cast.cjs');
    return csvStr => {
      const rows = CSV.parse(sample(csvStr));
      const reviver = fieldCast(rows, casts => (v, row, col) => (casts[col - 1] ?? infer)(v));
      return CSV.parse(csvStr, { typed: false }, reviver);
    };
  },
};