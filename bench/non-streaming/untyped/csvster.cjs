module.exports = {
  name: 'csvster',
  repo: 'https://github.com/obsius/csvster',
  load: async () => {
    const { default: Csvster } = await import('csvster');

    return csvStr => Csvster.read(csvStr, { trim: false });
  },
};
