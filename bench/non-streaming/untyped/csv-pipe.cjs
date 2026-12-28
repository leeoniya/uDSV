module.exports = {
  name: 'csv-pipe',
  repo: 'https://github.com/martsinlabs/csv-pipe',
  load: async () => {
    const { parse } = await import('csv-pipe');

    return csvStr => parse(csvStr, { header: false });
  },
};
