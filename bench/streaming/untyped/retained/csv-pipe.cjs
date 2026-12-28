const { createReadStream } = require('node:fs');
const stream = require('../stream.cjs');

module.exports = stream('csv-pipe', 'https://github.com/martsinlabs/csv-pipe', async () => {
  const { createCsvParser } = await import('csv-pipe');

  return async (path, onRow) => {
    const parser = createCsvParser({ header: false });
    for await (const row of parser.stream(createReadStream(path)))
      onRow(row);
  };
});
