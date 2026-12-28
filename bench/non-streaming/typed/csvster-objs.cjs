module.exports = {
  name: 'csvster typed {}',
  repo: 'https://github.com/obsius/csvster',
  load: async () => {
    const { default: Csvster } = await import('csvster');

    return (csvStr, path) => Csvster.read(csvStr, { trim: false, cast: true, header: true, map: true });
  },
};
