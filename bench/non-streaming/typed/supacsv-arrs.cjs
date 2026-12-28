module.exports = {
  name: 'supacsv/sync typed []',
  repo: 'https://github.com/CyrusNuevoDia/supacsv',
  load: async () => {
    const { parse } = await import('supacsv/sync');

    return (csvStr, path) => parse(csvStr, { header: false, cast: true });
  },
};
