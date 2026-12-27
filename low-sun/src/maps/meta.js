// Menu facts for each map. The road, scenery and light live in the file of the same id next to this one.
export const MAP_INFO = [
  { id: 'coast', name: 'Marrow Coast', kind: 'Coastal road', time: 'Golden hour', weather: 'Clear, sea spray', surface: 'Dry asphalt', hazard: 'Waves break over the lower road', shortcut: 'Fishermen\'s track under the headland', accent: '#f2b632' },
  { id: 'desert', name: 'Tin Mesa', kind: 'Desert highway', time: 'Late sun', weather: 'Heat and blown sand', surface: 'Dry asphalt, sand drifts', hazard: 'Dust devils shove you sideways', shortcut: 'Dry riverbed behind the mesa', accent: '#d9713a' },
  { id: 'forest', name: 'Halloran Wood', kind: 'Forest rally', time: 'Sun through mist', weather: 'After rain', surface: 'Dirt, mud, puddles', hazard: 'Logs rolling off the stack', shortcut: 'Sawmill cut', accent: '#6f8f4e' },
  { id: 'city', name: 'Ninefold', kind: 'City at night', time: 'Night', weather: 'Just stopped raining', surface: 'Wet asphalt, puddles', hazard: 'Trams cross on their own schedule', shortcut: 'Service alley behind the market', accent: '#38b8b0' },
  { id: 'docks', name: 'Pier Eleven', kind: 'Industrial docks', time: 'Dusk', weather: 'Drizzle, low fog', surface: 'Damp concrete, oil, puddles', hazard: 'Loaders hauling containers across', shortcut: 'Through the open warehouse', accent: '#c8402a' },
  { id: 'snow', name: 'Kasimir Pass', kind: 'Snowy mountain', time: 'Last light', weather: 'Light snow', surface: 'Packed snow, bare asphalt', hazard: 'Boulders coming down the slope', shortcut: 'Old switchback, very steep', accent: '#8fb4cf' },
];
export const mapInfo = id => MAP_INFO.find(m => m.id === id);
