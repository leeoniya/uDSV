const { createReadStream } = require('node:fs');
const stream = require('../stream.cjs');

module.exports = stream('csvloom', 'https://github.com/baozdemir/csvloom', async () => {
  const { parseStream } = await import('csvloom/stream');

  return async (path, onRow) => {
    for await (const batch of parseStream(createReadStream(path))) {
      for (const row of batch.data)
        onRow(row);
    }
  };
});
