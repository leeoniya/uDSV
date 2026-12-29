const { sample, objectCast } = require('../../lib/cast.cjs');

module.exports = {
  name: 'achilles-csv-parser typed {}',
  repo: 'https://github.com/freshp86/achilles-csv-parser',
  typing: ['custom'],
  load: async () => {
    const { parse } = await import('achilles-csv-parser');

    return csvStr => {
      const cast = objectCast(parse(sample(csvStr)));
      return parse(csvStr, (key, value) => cast(value, key));
    };
  },
};