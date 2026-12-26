/** @type {import('tailwindcss').Config} */
const c = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "media",
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        bg: c("bg"),
        fg: c("fg"),
        card: c("card"),
        muted: c("muted"),
        soft: c("soft"),
        border: c("border"),
        input: c("input"),
        primary: c("primary"),
        primary2: c("primary2"),
        accent: { DEFAULT: c("accent"), fg: c("accent-fg") },
        good: { DEFAULT: c("good"), bg: c("good-bg") },
        warn: { DEFAULT: c("warn"), bg: c("warn-bg") },
        bad: { DEFAULT: c("bad"), bg: c("bad-bg") },
        info: { DEFAULT: c("info"), bg: c("info-bg") },
        navy: "#0d1230",
      },
      // Plus Jakarta Sans per weight (custom fonts on native ignore fontWeight): font-jk-400 ... font-jk-800.
      fontFamily: {
        sans: ["PlusJakartaSans_500Medium"],
        "jk-400": ["PlusJakartaSans_400Regular"],
        "jk-500": ["PlusJakartaSans_500Medium"],
        "jk-600": ["PlusJakartaSans_600SemiBold"],
        "jk-700": ["PlusJakartaSans_700Bold"],
        "jk-800": ["PlusJakartaSans_800ExtraBold"],
      },
      borderRadius: { card: "18px", hero: "22px", field: "14px" },
    },
  },
  plugins: [],
};
