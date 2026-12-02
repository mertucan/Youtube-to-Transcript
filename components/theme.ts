import { Platform, TextStyle, ViewStyle } from "react-native";

/**
 * "Ink and paper": one ink-violet accent on cool slate neutrals. The
 * transcript is set in Literata, a serif made for long reading on screens,
 * so it reads like a printed page. Everything else uses the system sans.
 * All text colours pass WCAG AA on their backgrounds.
 */
export const colors = {
  background: "#F5F6FA",
  surface: "#FFFFFF",
  ink: "#1E2330", // 15.6:1 on white
  inkSoft: "#4B5565", // 7.4:1 on white
  inkFaint: "#5F6879", // 5.6:1 on white, 5.2:1 on background
  line: "#E3E6EE",
  lineStrong: "#CBD0DC",
  accent: "#5B3BD6", // 7.0:1 with white text
  accentPressed: "#4A2DBB",
  accentSoft: "#EEEAFD",
  accentInk: "#3E2496", // accent-coloured text on accentSoft
  success: "#15803D", // 5.0:1 with white text
  successSoft: "#E6F5EC",
  successInk: "#11632F",
  danger: "#B42318",
  dangerSoft: "#FDECEA",
  white: "#FFFFFF",
  scrim: "rgba(30, 35, 48, 0.06)",
};

export const fonts = {
  serif: "Literata_400Regular",
  serifBold: "Literata_700Bold",
  sans: Platform.select({ android: "sans-serif", default: undefined }),
  sansMedium: Platform.select({ android: "sans-serif-medium", default: undefined }),
};

/** Type scale (points). Transcript size is the user's setting. */
export const type = {
  display: 31,
  title: 24,
  heading: 21,
  body: 18,
  button: 19,
  small: 16,
  tiny: 15,
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 44 };
export const radius = { sm: 10, md: 16, lg: 20, pill: 999 };

/** Soft, ink-tinted shadow: lifts sheets without the generic grey halo. */
export const shadow = (level: 1 | 2 = 1): ViewStyle => ({
  shadowColor: "#2A1E6B",
  shadowOpacity: level === 1 ? 0.07 : 0.14,
  shadowRadius: level === 1 ? 12 : 20,
  shadowOffset: { width: 0, height: level === 1 ? 4 : 8 },
  elevation: level === 1 ? 2 : 6,
});

export const text = {
  display: { fontFamily: fonts.serifBold, fontSize: type.display, lineHeight: 38, color: colors.ink, letterSpacing: -0.3 } as TextStyle,
  title: { fontFamily: fonts.serifBold, fontSize: type.title, lineHeight: 31, color: colors.ink } as TextStyle,
  heading: { fontFamily: fonts.serifBold, fontSize: type.heading, lineHeight: 28, color: colors.ink } as TextStyle,
  body: { fontFamily: fonts.sans, fontSize: type.body, lineHeight: 26, color: colors.ink } as TextStyle,
  bodySoft: { fontFamily: fonts.sans, fontSize: type.body, lineHeight: 26, color: colors.inkSoft } as TextStyle,
  small: { fontFamily: fonts.sans, fontSize: type.small, lineHeight: 22, color: colors.inkSoft } as TextStyle,
  button: { fontFamily: fonts.sansMedium, fontSize: type.button, fontWeight: "700", letterSpacing: 0.1 } as TextStyle,
};
