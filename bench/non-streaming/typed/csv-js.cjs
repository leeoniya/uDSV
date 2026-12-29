module.exports = {
  name: 'csv-js typed []',
  repo: 'https://github.com/gkindel/csv-js',
  typing: ['native', 'custom'],
  load: async (typing = 'native') => {
    const { default: CSV } = await import('csv-js');
    let resolveType = CSV.resolve_type;

    if (typing === 'custom') {
      const { infer } = require('../../lib/cast.cjs');
      resolveType = infer;
    }

    return async (csvStr, path) => {
      const { DETECT_TYPES, resolve_type } = CSV;
      try {
        CSV.DETECT_TYPES = true;
        CSV.resolve_type = resolveType;
        return CSV.parse(csvStr);
      } finally {
        CSV.DETECT_TYPES = DETECT_TYPES;
        CSV.resolve_type = resolve_type;
      }
    };
  },
};