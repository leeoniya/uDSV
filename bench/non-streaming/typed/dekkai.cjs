const fs = require('fs');

module.exports = {
  name: 'dekkai typed []',
  repo: 'https://github.com/darionco/dekkai',
  load: async () => {
    const dekkai = require('dekkai/dist/umd/dekkai');

    // Keep Bun alive while dekkai compiles Wasm, before its worker starts.
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('dekkai did not start within 30 seconds.')), 30_000);
      dekkai.init(1).then(resolve, reject).finally(() => clearTimeout(timer));
    });

    return async (csvStr, path) => {
      const file = fs.openSync(path);
      try {
        const table = await dekkai.tableFromLocalFile(file);
        const rows = [];
        await table.forEach(row => {
          const rowArr = [];
          row.forEachTyped(val => rowArr.push(val));
          rows.push(rowArr);
        });
        return rows;
      } finally {
        fs.closeSync(file);
      }
    };
  },
  unload: () => {
    const dekkai = require('dekkai/dist/umd/dekkai');

    dekkai.terminate();
  },
};