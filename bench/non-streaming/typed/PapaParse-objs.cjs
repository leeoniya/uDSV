module.exports = {
  name: 'PapaParse typed {}',
  repo: 'https://github.com/mholt/PapaParse',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const { default: Papa } = await import('papaparse');

    if (typing === 'native')
      return csvStr => Papa.parse(csvStr, { header: true, dynamicTyping: true }).data;

    const { sample, fieldCast, byName } = require('../../lib/cast.cjs');
    return csvStr => Papa.parse(csvStr, {
      header: true,
      transform: fieldCast(Papa.parse(sample(csvStr)).data, byName),
    }).data;
  },
};