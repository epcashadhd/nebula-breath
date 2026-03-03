export const COLORS = {
  background: 0xF0EBE5,
  palette: [
    0x8FA39D, // Sage
    0xB6A6A0, // Dusty Rose
    0x8D9FAD, // Muted Blue
    0xD6CFC7, // Warm Grey
    0x6E7C85  // Deep Slate
  ],
  uiRelax: 0x8FA39D, // Sage green for relax
  uiTense: 0xE29578  // Muted Terra-cotta for tense
};

export const AUDIO_CONFIG = {
  lfoMinFreq: 0.1, // Hz - Very slow breathing
  lfoMaxFreq: 3.0, // Hz - Heartbeat
  filterMinFreq: 60,  // Hz - Deep rumble/hum
  filterMaxFreq: 350, // Hz - Audible but still muffled
};

export const VISUAL_CONFIG = {
  particleCount: 600,
  sphereRadius: 6, // Radius of the "perfect sphere"
  cloudRadius: 18, // Spread of the "cloud"
};