export const colors = {
  background: "#141719",
  surface: "#1C2022",
  raised: "#272D30",
  border: "#383F41",
  outline: "#525B5C",
  gold: "#E6B957",
  goldPressed: "#F2CB79",
  goldSurface: "#393121",
  text: "#F3F1EC",
  secondary: "#BAC1C0",
  muted: "#A0AAA9",
  danger: "#FFAA9E",
  mapPin: "#C88C20",
  mapPinStroke: "#FFF9E8",
  mapPinActive: "#473116",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
export const radii = { control: 6 } as const;
export const typography = {
  display: { fontWeight: "700", letterSpacing: -0.6 },
  eyebrow: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.9,
    textTransform: "uppercase",
    color: colors.muted,
  },
} as const;
export const touchMin = 44;
