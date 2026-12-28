module.exports = {
  name: 'supacsv/sync typed cols',
  repo: 'https://github.com/CyrusNuevoDia/supacsv',
  load: async () => {
    const { parse } = await import('supacsv/sync');

    return (csvStr, path) => {
      let cols = Object.values(parse(csvStr, { layout: 'columns', cast: true, header: true }));
      cols._isCols = true;
      return cols;
    };
  },
};
