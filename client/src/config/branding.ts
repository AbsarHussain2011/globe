// HACKATHON: this is the one file to edit for theme/branding. Everything here is applied at boot.
export const BRAND = {
  nameParts: ['GLOBE', 'OVER'] as const,
  product: 'LIVE GLOBAL INTELLIGENCE',
  tagline: 'EXPLORE • ANALYZE • STAY INFORMED',
  searchPlaceholder: 'Search any country, event or NASA object…',

  agentName: 'Jenus',
  agentSubtitle: 'Your AI Global Assistant',
  agentGreeting: "Hi! I'm Jenus. I fetch live data (earthquakes, NASA, weather, countries) and answer from it. Ask me anything about global events.",
  suggestedPrompts: [
    "Summarize today's global activity",
    'Explain the strongest earthquake right now',
    'Any dangerous near-Earth objects today?',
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
