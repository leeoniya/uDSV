const { sample, fieldCast, byRowColumn } = require('../../lib/cast.cjs');

module.exports = {
  name: 'csv-simple-parser typed {}',
  repo: 'https://github.com/fabiospampinato/csv-simple-parser',
  typing: ['native', 'custom'],
  load: async (typing = 'custom') => {
    const { default: parse } = await import('csv-simple-parser');

    if (typing === 'native')
      return csvStr => parse(csvStr, { header: true, infer: true });

    return csvStr => parse(csvStr, {
      header: true,
      infer: fieldCast(parse(sample(csvStr)), byRowColumn),
    });
  },
};