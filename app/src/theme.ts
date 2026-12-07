// HoneyFinder mobile tokens — adapted from frontend/src/index.css (--hf-*).
// Kept as a plain TS module so screens/components share one palette without a design-system package.

export const colors = {
  black: "#050505",
  charcoal: "#121212",
  panel: "#1a1a1a",
  panelRaised: "#222222",
  border: "#2e2a22",
  borderStrong: "#4a3f2a",

  gold: "#c9a227",
  goldDim: "#8a7020",
  goldBright: "#e0b93a",
  amber: "#d4a84b",
  orange: "#c45c26",
  magenta: "#e0187a",

  cream: "#f2e8d5",
  creamMuted: "#b8ab94",
  text: "#ebe4d4",
  textDim: "#8f8573",

  mapPin: "#c9a227",
  mapPinStroke: "#f2e8d5",
  mapPinActive: "#c45c26",
  danger: "#c45c26",
  overlay: "rgba(5, 5, 5, 0.72)",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sharp: 2,
  control: 4,
} as const;

export const typography = {
  // System stacks that read close to Syne / IBM Plex on Android without shipping font files.
  display: {
    fontFamily: "sans-serif-condensed",
    fontWeight: "700" as const,
    letterSpacing: -0.3,
  },
  body: {
    fontFamily: "sans-serif",
  },
  eyebrow: {
    fontFamily: "sans-serif-medium",
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: "uppercase" as const,
    color: colors.orange,
  },
};

/** Minimum comfortable touch target on phone. */
export const touchMin = 44;
