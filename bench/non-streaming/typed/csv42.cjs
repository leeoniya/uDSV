module.exports = {
  name: 'csv42 typed {}',
  repo: 'https://github.com/josdejong/csv42',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    // https://github.com/josdejong/csv42#csv2jsontcsv-string-options-jsonoptions--t
    // Native: numbers and embedded json, but no all-caps bools, no dates
    const { csv2json } = await import('csv42');

    const options = { nested: false, header: true };
    if (typing === 'custom') {
      const { infer } = require('../../lib/cast.cjs');
      options.parseValue = infer;
    }

    return (csvStr, path) => new Promise(res => {
      let rows = csv2json(csvStr, options);
      res(rows);
    });
  },
};