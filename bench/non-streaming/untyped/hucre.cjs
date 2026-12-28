module.exports = {
  name: 'hucre/csv',
  repo: 'https://github.com/productdevbook/hucre',
  load: async () => {
    const { parseCsv } = await import('hucre/csv');

    return csvStr => parseCsv(csvStr, { typeInference: false });
  },
};
