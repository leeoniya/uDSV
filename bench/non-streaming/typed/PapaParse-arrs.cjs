module.exports = {
  name: 'PapaParse typed []',
  repo: 'https://github.com/mholt/PapaParse',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const { default: Papa } = await import('papaparse');

    if (typing === 'native')
      return csvStr => Papa.parse(csvStr, { header: false, dynamicTyping: true }).data;

    const { sample, fieldCast } = require('../../lib/cast.cjs');
    return csvStr => Papa.parse(csvStr, { transform: fieldCast(Papa.parse(sample(csvStr)).data) }).data;
  },
};