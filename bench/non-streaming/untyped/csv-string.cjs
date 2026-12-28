module.exports = {
  name: 'csv-string',
  repo: 'https://github.com/Inist-CNRS/node-csv-string',
  load: async () => {
    const { parse } = await import('csv-string');

    return csvStr => parse(csvStr);
  },
};
