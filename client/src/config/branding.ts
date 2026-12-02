// HACKATHON: this is the one file to edit for theme/branding. Everything here is applied at boot.
export const BRAND = {
  nameParts: ['globe', 'over'] as const,
  product: 'LIVE EVENT MONITOR',
  tagline: 'Earthquakes, natural events and near-Earth objects, from public feeds',
  searchPlaceholder: 'country, place or object name',

  agentName: 'Jenus',
  agentSubtitle: 'Answers only from live feeds, and lists which ones it used.',
  agentGreeting: 'Jenus here. Ask about earthquakes, natural events, near-Earth objects, weather or a country. I pull live data for each question and name the sources I used.',
  suggestedPrompts: [
    'What happened worldwide in the last 24 hours?',
    'Details on the strongest earthquake right now',
    'Any hazardous near-Earth objects today?',
  ],

  /** Globe auto-rotation, degrees per second (2 = one full turn in 3 minutes). */
  rotationDegPerSec: 2,
  mapStyle: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
};

/** Prompts shown after a country is selected on the globe. */
export const countryPrompts = (country: string, capital?: string): string[] => [
  `Any earthquakes near ${country} right now?`,
  capital ? `What's the weather in ${capital}?` : `What's the weather in ${country}?`,
  `Any natural events or hazards affecting ${country} today?`,
];
