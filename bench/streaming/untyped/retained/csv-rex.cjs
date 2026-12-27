module.exports = {
  name: '@datastream/csv (stream)',
  repo: 'https://github.com/willfarrell/datastream/tree/main/packages/csv',
  load: async () => {
    const { createReadStream } = await import('node:fs');
    const { pipejoin, streamToArray } = await import('@datastream/core');
    const { csvDetectDelimitersStream, csvParseStream } = await import('@datastream/csv');

    return (csvStr, path) => {
      const detect = csvDetectDelimitersStream();
      return streamToArray(pipejoin([
        createReadStream(path),
        detect,
        csvParseStream({ newlineChar: () => detect.result().value.newlineChar }),
      ]));
    };
  },
};
