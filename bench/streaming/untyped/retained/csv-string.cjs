const { createReadStream } = require('node:fs');
const { pipeline } = require('node:stream/promises');
const stream = require('../stream.cjs');

module.exports = stream('csv-string', 'https://github.com/Inist-CNRS/node-csv-string', async () => {
  const { createStream } = await import('csv-string');

  // csv-string decodes each chunk separately, so split only at UTF-8 boundaries.
  return (path, onRow) => pipeline(createReadStream(path, 'utf8'), createStream().on('data', onRow));
});
