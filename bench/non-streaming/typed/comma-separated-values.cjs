const { sample, columnCasts } = require('../../lib/cast.cjs');

module.exports = {
  name: 'comma-separated-values typed {}',
  repo: 'https://github.com/CyrusOfEden/CSV.js',
  typing: ['native', 'custom'],
  load: (typing = 'native') => {
    const CSV = require('comma-separated-values');

    return csvStr => CSV.parse(csvStr, {
      header: true,
      cast: typing === 'custom' ? columnCasts(CSV.parse(sample(csvStr), { cast: false })) : true,
    });
  },
};