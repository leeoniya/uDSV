module.exports = {
  name: 'hucre/csv typed {}',
  repo: 'https://github.com/productdevbook/hucre',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const { parseCsv, parseCsvObjects } = await import('hucre/csv');
    if (typing === 'native')
      return csvStr => parseCsvObjects(csvStr, { header: true, typeInference: true }).data;

    const { sample, fieldCast } = require('../../lib/cast.cjs');
    return csvStr => {
      const cast = fieldCast(parseCsv(sample(csvStr), { typeInference: false }));
      return parseCsvObjects(csvStr, {
        header: true,
        typeInference: false,
        transformValue: (value, key, row, col) => value == null ? value : cast(value, col),
      }).data;
    };
  },
};
