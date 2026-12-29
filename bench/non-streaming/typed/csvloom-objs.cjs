module.exports = {
  name: 'csvloom typed {}',
  repo: 'https://github.com/baozdemir/csvloom',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const { parse } = await import('csvloom');

    if (typing === 'native')
      return csvStr => parse(csvStr, { header: true, dynamicTyping: true }).data;

    const { sample, fieldCast, byName } = require('../../lib/cast.cjs');
    return csvStr => parse(csvStr, {
      header: true,
      transform: fieldCast(parse(sample(csvStr)).data, byName),
    }).data;
  },
};
