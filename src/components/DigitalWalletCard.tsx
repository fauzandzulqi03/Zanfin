import React from "react";
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { Colors, Fonts } from "../theme/tokens";

interface DigitalWalletCardProps {
  height?: number;
  children: React.ReactNode;
  claspContent?: React.ReactNode;
  onClaspPress?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
}

export function DigitalWalletCard({
  height = 158,
  children,
  claspContent,
  onClaspPress,
  contentStyle,
}: DigitalWalletCardProps) {
  const frontHeight = height - 12;

  return (
    <View style={[styles.container, { height }]}>
      {/* Back Layer */}
      <View style={styles.backLayerWrapper}>
        <Svg width="100%" height={36} viewBox="0 0 338 36" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="walletBackGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={Colors.walletBackTop} />
              <Stop offset="1" stopColor={Colors.walletBackBottom} />
            </LinearGradient>
          </Defs>
          <Path
            d="M18 0 H320 A18 18 0 0 1 338 18 V36 H0 V18 A18 18 0 0 1 18 0 Z"
            fill="url(#walletBackGrad)"
            stroke={Colors.walletBackBorder}
            strokeWidth={1}
          />
        </Svg>
      </View>

      {/* Front Notched Body */}
      <View style={[styles.frontBodyWrapper, { height: frontHeight }]}>
        <Svg
          width="100%"
          height={frontHeight}
          viewBox={`0 0 358 ${frontHeight}`}
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id="walletFrontGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={Colors.walletDarkStart} />
              <Stop offset="0.65" stopColor={Colors.walletDarkMid} />
              <Stop offset="1" stopColor={Colors.walletDarkEnd} />
            </LinearGradient>
          </Defs>
          <Path
            d={`M24 0h98c16 0 22 10 57 10 35 0 41-10 57-10h98c13.255 0 24 10.745 24 24v${
              frontHeight - 48
            }c0 13.255-10.745 24-24 24h-310c-13.255 0-24-10.745-24-24v-${
              frontHeight - 48
            }c0-13.255 10.745-24 24-24z`}
            fill="url(#walletFrontGrad)"
            stroke={Colors.walletBorder}
            strokeWidth={1}
          />
        </Svg>

        {/* Inner Content */}
        <View style={[styles.innerContent, contentStyle]}>{children}</View>
      </View>

      {/* Right Clasp Tab */}
      {claspContent ? (
        onClaspPress ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onClaspPress}
            style={[styles.claspTab, styles.claspTabInteractive]}
          >
            <Svg
              width="100%"
              height="100%"
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Defs>
                <LinearGradient id="claspGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={Colors.walletBackTop} />
                  <Stop offset="1" stopColor={Colors.walletBackBottom} />
                </LinearGradient>
              </Defs>
              <Path
                d="M18 0 H200 V36 H18 A18 18 0 0 1 0 18 A18 18 0 0 1 18 0 Z"
                fill="url(#claspGrad)"
              />
            </Svg>
            {claspContent}
          </TouchableOpacity>
        ) : (
          <View style={styles.claspTab}>
            <Svg
              width="100%"
              height="100%"
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Defs>
                <LinearGradient id="claspGradStatic" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={Colors.walletBackTop} />
                  <Stop offset="1" stopColor={Colors.walletBackBottom} />
                </LinearGradient>
              </Defs>
              <Path
                d="M18 0 H200 V36 H18 A18 18 0 0 1 0 18 A18 18 0 0 1 18 0 Z"
                fill="url(#claspGradStatic)"
              />
            </Svg>
            {claspContent}
          </View>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    position: "relative",
  },
  backLayerWrapper: {
    position: "absolute",
    left: 10,
    right: 10,
    top: 0,
    height: 36,
    zIndex: 0,
  },
  frontBodyWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 12,
    zIndex: 1,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
  },
  innerContent: {
    flex: 1,
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 18,
    justifyContent: "space-between",
  },
  claspTabInteractive: {
    justifyContent: "flex-start",
    paddingHorizontal: 12,
  },
  claspTab: {
    position: "absolute",
    right: 0,
    top: 34,
    minWidth: 64,
    height: 36,
    paddingHorizontal: 14,
    backgroundColor: Colors.walletBackBottom,
    borderTopLeftRadius: 18,
    borderBottomLeftRadius: 18,
    borderWidth: 1,
    borderRightWidth: 0,
    borderColor: Colors.walletBackBorder,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
    shadowColor: "#000000",
    shadowOffset: { width: -2, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
});

export function WalletLabel({ children }: { children: string }) {
  return (
    <Text
      numberOfLines={1}
      ellipsizeMode="tail"
      style={{
        fontFamily: Fonts.medium,
        fontSize: 12,
        color: Colors.textOnDarkMuted,
      }}
    >
      {children}
    </Text>
  );
}
