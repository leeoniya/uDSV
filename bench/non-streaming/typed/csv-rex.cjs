const { sample, fieldCast } = require('../../lib/cast.cjs');

module.exports = {
  name: 'csv-rex typed []',
  repo: 'https://github.com/willfarrell/csv-rex',
  typing: ['custom'],
  load: async () => {
    const { parse } = await import('csv-rex');

    return (csvStr, path) => parse(csvStr, {
      header: false,
      coerceField: fieldCast(parse(sample(csvStr), { header: false })),
    });
  },
};