module.exports = {
  name: 'csvloom typed {}',
  repo: 'https://github.com/baozdemir/csvloom',
  load: async () => {
    const { parse } = await import('csvloom');

    return (csvStr, path) => parse(csvStr, { header: true, dynamicTyping: true }).data;
  },
};
