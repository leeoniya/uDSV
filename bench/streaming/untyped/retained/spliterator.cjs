const stream = require('../stream.cjs');

module.exports = stream('spliterator', 'https://github.com/sister-software/spliterator', async () => {
  const { CSVSpliterator, CharacterSequence } = await import('spliterator');
  await CharacterSequence.whenReady();

  // Disable whole-file buffering even for the small litmus inputs.
  return (path, onRow) => CSVSpliterator.fromAsync(path, {
    mode: 'array', header: false, trim: false, bulkThreshold: 0,
  }).forEach(onRow);
});
