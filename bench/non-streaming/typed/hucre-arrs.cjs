module.exports = {
  name: 'hucre/csv typed []',
  repo: 'https://github.com/productdevbook/hucre',
  load: async () => {
    const { parseCsv } = await import('hucre/csv');

    return (csvStr, path) => parseCsv(csvStr, { typeInference: true });
  },
};
