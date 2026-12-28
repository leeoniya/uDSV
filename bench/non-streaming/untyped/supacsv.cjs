module.exports = {
  name: 'supacsv/sync',
  repo: 'https://github.com/CyrusNuevoDia/supacsv',
  load: async () => {
    const { parse } = await import('supacsv/sync');

    return csvStr => parse(csvStr, { header: false, cast: false });
  },
};
