const { createReadStream } = require('node:fs');
const stream = require('../stream.cjs');

module.exports = stream('csvster', 'https://github.com/obsius/csvster', async () => {
  const { default: Csvster } = await import('csvster');

  return (path, onRow) => Csvster.readStream(createReadStream(path), onRow, { trim: false });
});
