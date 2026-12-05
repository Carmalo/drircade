import { analyze, estimateTempo, generate, DIFFS } from './mapper.js';
self.onmessage = e => {
  const { id, data, sampleRate, seed } = e.data;
  try {
    const an = analyze(data, sampleRate);
    const tempo = estimateTempo(an);
    const maps = {};
    for (const d of Object.keys(DIFFS)) maps[d] = generate(an, tempo, d, seed);
    self.postMessage({ id, ok: true, tempo, maps, duration: an.duration });
  } catch (err) { self.postMessage({ id, ok: false, error: String(err) }); }
};
