const { createReadStream } = require('node:fs');
const stream = require('../stream.cjs');

module.exports = stream('supacsv', 'https://github.com/CyrusNuevoDia/supacsv', async () => {
  const { parse } = await import('supacsv/stream');

  return (path, onRow) => parse(createReadStream(path), { header: false, cast: false }, onRow);
});
