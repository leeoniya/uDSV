module.exports = {
  name: 'csv-pipe typed []',
  repo: 'https://github.com/martsinlabs/csv-pipe',
  load: async () => {
    const { parse } = await import('csv-pipe');

    return (csvStr, path) => parse(csvStr, { header: false, dynamicTyping: true });
  },
};
