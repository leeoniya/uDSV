const getCasts = require('../../lib/supacsv-cast.cjs');

module.exports = {
  name: 'supacsv/sync typed []',
  repo: 'https://github.com/CyrusNuevoDia/supacsv',
  typing: ['native', 'custom'],
  load: async (typing = 'custom') => {
    const { parse } = await import('supacsv/sync');

    return csvStr => parse(csvStr, { header: false, cast: getCasts(parse, csvStr, typing) });
  },
};
