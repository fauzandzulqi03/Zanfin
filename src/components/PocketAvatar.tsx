import React from "react";
import { Image, ImageStyle, View } from "react-native";
import { Banknote, Landmark, Wallet } from "lucide-react-native";
import { POCKET_LOGOS } from "../constants/providers";
import { Colors } from "../theme/tokens";
import { LogoKey } from "../types/models";

interface PocketAvatarProps {
  logoKey: LogoKey;
  size?: number;
  borderRadius?: number;
  colorHex?: string;
  backgroundColor?: string;
  iconColor?: string;
}

const FULL_BLEED_LOGOS = new Set<LogoKey>([
  "dana",
  "gopay",
  "ovo",
  "shopeepay",
  "jago",
]);

const LOGO_TRANSFORMS: Partial<Record<LogoKey, ImageStyle["transform"]>> = {
  bca: [{ scale: 0.96 }, { translateX: -1.5 }],
  bri: [{ scale: 1.15 }],
  mandiri: [{ scale: 1.6 }, { translateX: 2 }, { translateY: 0 }],
  bjb: [{ scale: 1.45 }, { translateY: -2 }],
  bsi: [{ translateX: 0.5 }],
};

export function PocketAvatar({
  logoKey,
  size = 40,
  borderRadius = 12,
  colorHex,
  backgroundColor,
  iconColor,
}: PocketAvatarProps) {
  const logoSource = POCKET_LOGOS[logoKey];
  const iconSize = Math.round(size * 0.48);
  const resolvedIconColor = iconColor ?? colorHex ?? Colors.primary;
  const resolvedBgColor =
    backgroundColor ?? (colorHex ? `${colorHex}18` : Colors.bgMuted);

  if (logoSource) {
    if (FULL_BLEED_LOGOS.has(logoKey)) {
      return (
        <View
          style={{
            width: size,
            height: size,
            borderRadius,
            backgroundColor: "#FFFFFF",
            padding: 0,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Image
            source={logoSource}
            style={{
              width: "100%",
              height: "100%",
              transform: [{ scale: 1.04 }],
            }}
            resizeMode="cover"
          />
        </View>
      );
    }

    const innerPadding = size >= 36 ? 5 : Math.max(2, Math.round(size * 0.1));
    const logoTransform = LOGO_TRANSFORMS[logoKey];
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius,
          backgroundColor: "#FFFFFF",
          borderWidth: 1,
          borderColor: "#E2E8F0",
          padding: innerPadding,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: "100%",
            height: "100%",
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          <Image
            source={logoSource}
            style={[
              {
                width: "100%",
                height: "100%",
                backgroundColor: "transparent",
              },
              logoTransform ? { transform: logoTransform } : null,
            ]}
            resizeMode="contain"
          />
        </View>
      </View>
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius,
        backgroundColor: resolvedBgColor,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {logoKey === "cash" ? (
        <Banknote size={iconSize} color={resolvedIconColor} strokeWidth={2} />
      ) : logoKey === "bank" ? (
        <Landmark size={iconSize} color={resolvedIconColor} strokeWidth={2} />
      ) : (
        <Wallet size={iconSize} color={resolvedIconColor} strokeWidth={2} />
      )}
    </View>
  );
}
