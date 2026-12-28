module.exports = {
  name: 'csvloom',
  repo: 'https://github.com/baozdemir/csvloom',
  load: async () => {
    const { parse } = await import('csvloom');

    return csvStr => parse(csvStr).data;
  },
};
