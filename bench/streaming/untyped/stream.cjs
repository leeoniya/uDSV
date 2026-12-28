// Both modes consume the same header-inclusive stream of string arrays.
module.exports = function stream(name, repo, loadReader) {
  return {
    name: name + ' (stream)',
    repo,
    load: async () => {
      const read = await loadReader();

      return async (csvStr, path) => {
        const rows = [];
        await read(path, row => { rows.push(row); });
        return rows;
      };
    },
    sum: {
      name: name + ' (stream, sum)',
      repo,
      load: async () => {
        const read = await loadReader();

        return async (csvStr, path) => {
          let header = true;
          let sum = 0;

          await read(path, row => {
            if (header)
              header = false;
            else
              sum += +row[6];
          });

          return [[sum], [sum]];
        };
      },
    },
  };
};
