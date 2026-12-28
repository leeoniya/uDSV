module.exports = {
  name: 'spliterator',
  repo: 'https://github.com/sister-software/spliterator',
  load: async () => {
    const { CharacterSequence, CSVSpliterator } = await import('spliterator');
    await CharacterSequence.whenReady();

    return csvStr => CSVSpliterator.from(csvStr, { mode: 'array', header: false, trim: false }).toArray();
  },
};
