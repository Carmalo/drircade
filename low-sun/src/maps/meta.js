// What the menus say about each road. The road itself is in the file of the same id.
export const MAP_INFO = [
  {
    id: 'coast',
    name: 'Cabo Torto',
    kind: 'Coast road',
    note: 'Waves come over the low bit after the lighthouse.',
    cut: "Fishermen's track, inside the headland",
  },
  {
    id: 'desert',
    name: 'Red Flats',
    kind: 'Desert highway',
    note: 'Dust devils push you about. Less grip where the sand has blown over.',
    cut: 'The dry riverbed',
  },
  {
    id: 'forest',
    name: 'Serra do Lobo',
    kind: 'Forest stage',
    note: 'Mud, puddles, and logs that get loose.',
    cut: 'Through the sawmill',
  },
  {
    id: 'city',
    name: 'Baixa',
    kind: 'City at night',
    note: "Wet streets. The trams don't stop for you.",
    cut: 'Alley behind the market',
  },
  {
    id: 'docks',
    name: 'Doca 11',
    kind: 'Container port',
    note: 'Loaders cross without looking. Oil and puddles.',
    cut: 'Through the open warehouse',
  },
  {
    id: 'snow',
    name: 'Alto da Neve',
    kind: 'Mountain pass',
    note: 'Snow, some bare road, the odd boulder.',
    cut: 'The old road, very steep',
  },
];
export const mapInfo = id => MAP_INFO.find(m => m.id === id);
