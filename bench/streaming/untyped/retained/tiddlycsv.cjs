const fs = require('fs');

module.exports = {
  name: 'tiddlycsv (stream)',
  repo: 'https://github.com/samthor/tiddlycsv',
  load: async () => {
    const { buildCSVChunkStreamer } = await import('tiddlycsv');

    return async (csvStr, path) => {
      const parse = buildCSVChunkStreamer();
      const rows = [];

      for await (const chunk of fs.createReadStream(path, 'utf8'))
        rows.push(...parse(chunk));

      rows.push(...parse('', true));
      return rows;
    };
  },
};