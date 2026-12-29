const { sample, columnCasts } = require('./cast.cjs');

module.exports = (parse, csvStr, typing) => {
  // Native casting skips quoted cells. Custom casts apply to both kinds of cells.
  return typing === 'native' ? true : columnCasts(parse(sample(csvStr), { header: false, cast: false }));
};
