/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        surface: "#FFFFFF",
        muted: "#F1F5F9",
        border: "#E2E8F0",
        primary: "#0F172A",
        accent: "#1D4ED8",
        "accent-soft": "#EFF6FF",
        secondary: "#64748B",
        subtle: "#475569",
        placeholder: "#94A3B8",
        income: "#047857",
        "income-soft": "#ECFDF5",
        expense: "#DC2626",
        "expense-soft": "#FEF2F2",
        receivable: "#B45309",
        "receivable-soft": "#FFFBEB",
        transfer: "#2563EB",
      },
      fontFamily: {
        jakarta: ["PlusJakartaSans_400Regular"],
        "jakarta-medium": ["PlusJakartaSans_500Medium"],
        "jakarta-semibold": ["PlusJakartaSans_600SemiBold"],
        "jakarta-bold": ["PlusJakartaSans_700Bold"],
        "jakarta-extrabold": ["PlusJakartaSans_800ExtraBold"],
      },
    },
  },
  plugins: [],
};
