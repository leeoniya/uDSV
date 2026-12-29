const getCasts = require('../../lib/supacsv-cast.cjs');

module.exports = {
  name: 'supacsv/sync typed cols',
  repo: 'https://github.com/CyrusNuevoDia/supacsv',
  typing: ['native', 'custom'],
  load: async (typing = 'custom') => {
    const { parse } = await import('supacsv/sync');

    return csvStr => {
      let cols = Object.values(parse(csvStr, { layout: 'columns', cast: getCasts(parse, csvStr, typing), header: true }));
      cols._isCols = true;
      return cols;
    };
  },
};
