module.exports = {
  name: 'hucre/csv typed {}',
  repo: 'https://github.com/productdevbook/hucre',
  load: async () => {
    const { parseCsvObjects } = await import('hucre/csv');

    return (csvStr, path) => parseCsvObjects(csvStr, { header: true, typeInference: true }).data;
  },
};
