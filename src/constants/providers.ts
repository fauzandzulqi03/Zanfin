import { ImageSourcePropType } from "react-native";
import { LogoKey, PocketType } from "../types/models";

export interface EWalletProvider {
  key: LogoKey;
  label: string;
  colorHex: string;
  logo?: ImageSourcePropType;
}

export const EWALLET_LOGOS: Partial<Record<LogoKey, ImageSourcePropType>> = {
  dana: require("../../assets/logos/Dana.png"),
  gopay: require("../../assets/logos/Gopay.png"),
  ovo: require("../../assets/logos/Ovo.webp"),
  shopeepay: require("../../assets/logos/Shopeepay2.png"),
};

export const BANK_LOGOS: Partial<Record<LogoKey, ImageSourcePropType>> = {
  bca: require("../../assets/logos/BCA.png"),
  bri: require("../../assets/logos/BRI.png"),
  mandiri: require("../../assets/logos/Mandiri.avif"),
  bni: require("../../assets/logos/BNI.png"),
  bjb: require("../../assets/logos/BJB.webp"),
  bsi: require("../../assets/logos/BSI.webp"),
  seabank: require("../../assets/logos/Seabank.png"),
  jago: require("../../assets/logos/Jago.jpg"),
};

export const POCKET_LOGOS: Partial<Record<LogoKey, ImageSourcePropType>> = {
  ...EWALLET_LOGOS,
  ...BANK_LOGOS,
};

export const EWALLET_PROVIDERS: EWalletProvider[] = [
  {
    key: "dana",
    label: "DANA",
    colorHex: "#118EEA",
    logo: EWALLET_LOGOS.dana,
  },
  {
    key: "gopay",
    label: "GoPay",
    colorHex: "#00AED6",
    logo: EWALLET_LOGOS.gopay,
  },
  {
    key: "ovo",
    label: "OVO",
    colorHex: "#4C3494",
    logo: EWALLET_LOGOS.ovo,
  },
  {
    key: "shopeepay",
    label: "ShopeePay",
    colorHex: "#EE4D2D",
    logo: EWALLET_LOGOS.shopeepay,
  },
];

export const BANK_PROVIDERS: EWalletProvider[] = [
  {
    key: "bca",
    label: "BCA",
    colorHex: "#00529C",
    logo: BANK_LOGOS.bca,
  },
  {
    key: "bri",
    label: "BRI",
    colorHex: "#00529C",
    logo: BANK_LOGOS.bri,
  },
  {
    key: "mandiri",
    label: "Mandiri",
    colorHex: "#003D79",
    logo: BANK_LOGOS.mandiri,
  },
  {
    key: "bni",
    label: "BNI",
    colorHex: "#F15A23",
    logo: BANK_LOGOS.bni,
  },
  {
    key: "bjb",
    label: "BJB",
    colorHex: "#005596",
    logo: BANK_LOGOS.bjb,
  },
  {
    key: "bsi",
    label: "BSI",
    colorHex: "#00A39D",
    logo: BANK_LOGOS.bsi,
  },
  {
    key: "seabank",
    label: "SeaBank",
    colorHex: "#EE4D2D",
    logo: BANK_LOGOS.seabank,
  },
  {
    key: "jago",
    label: "Jago",
    colorHex: "#F5A623",
    logo: BANK_LOGOS.jago,
  },
];

export const POCKET_TYPE_LABELS: Record<PocketType, string> = {
  cash: "Tunai",
  ewallet: "E-Wallet",
  bank: "Bank",
};

export const ACCENT_COLORS = [
  "#0F172A",
  "#1D4ED8",
  "#118EEA",
  "#00AED6",
  "#4C3494",
  "#EE4D2D",
  "#059669",
  "#D97706",
];
