module.exports = {
  name: 'supacsv (auto workers)',
  repo: 'https://github.com/CyrusNuevoDia/supacsv',
  load: async () => {
    const { parse, terminatePool } = await import('supacsv');
    module.exports.unload = terminatePool;

    return csvStr => parse(csvStr, { header: false, cast: false, workers: 'auto' });
  },
};
