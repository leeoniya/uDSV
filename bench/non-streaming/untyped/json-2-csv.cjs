module.exports = {
  name: 'json-2-csv',
  repo: 'https://github.com/mrodrig/json-2-csv',
  load: async () => {
    const { csv2json } = await import('json-2-csv');

    return (csvStr, path) => csv2json(csvStr, { parseValue: v => v });
  },
};