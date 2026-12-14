import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChartColumn, Home, Users, Wallet } from "lucide-react-native";
import { VoiceTransactionButton } from "../../src/components/VoiceTransactionButton";
import { Colors, Fonts } from "../../src/theme/tokens";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

function TabItem({
  route,
  index,
  state,
  descriptors,
  emitter,
  navigateToTab,
}: Pick<TabBarProps, "state" | "descriptors" | "emitter" | "navigateToTab"> & {
  route: TabBarProps["state"]["routes"][number];
  index: number;
}) {
  const { options } = descriptors[route.key];
  const label = typeof options.title === "string" ? options.title : route.name;
  const isFocused = state.index === index;
  const color = isFocused ? Colors.accent : Colors.textSecondary;

  const onPress = () => {
    const event = emitter.emit({
      type: "tabPress",
      target: route.key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) navigateToTab(route.key);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={options.tabBarAccessibilityLabel}
      key={route.key}
      onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
      onPress={onPress}
      style={styles.tabItem}
    >
      {options.tabBarIcon?.({ focused: isFocused, color, size: 20 })}
      <Text numberOfLines={1} style={[styles.tabLabel, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function DockedTabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2);
  const [barWidth, setBarWidth] = React.useState(0);
  const centerX = barWidth / 2;
  const archPath = barWidth > 0
    ? `M0 1H${centerX - 57.05}A26 26 0 0 1 ${centerX - 33.88} 15.22A38 38 0 0 0 ${centerX + 33.88} 15.22A26 26 0 0 1 ${centerX + 57.05} 1H${barWidth}V68H0Z`
    : "";

  return (
    <View
      onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
      style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom - 18, 2) }]}
    >
      {archPath ? (
        <Svg
          height={68}
          pointerEvents="none"
          style={styles.archBackground}
          viewBox={`0 0 ${barWidth} 68`}
          width={barWidth}
        >
          <Path d={archPath} fill="#FFFFFF" stroke="#E2E8F0" strokeWidth={1} />
        </Svg>
      ) : null}
      <View pointerEvents="none" style={styles.safeAreaBackground} />
      <View style={styles.tabs}>
        {leftRoutes.map((route, index) => (
          <TabItem
            descriptors={descriptors}
            emitter={emitter}
            index={index}
            key={route.key}
            navigateToTab={navigateToTab}
            route={route}
            state={state}
          />
        ))}
        <View pointerEvents="none" style={styles.voiceSpacer} />
        {rightRoutes.map((route, index) => (
          <TabItem
            descriptors={descriptors}
            emitter={emitter}
            index={index + leftRoutes.length}
            key={route.key}
            navigateToTab={navigateToTab}
            route={route}
            state={state}
          />
        ))}
      </View>
      <View pointerEvents="box-none" style={styles.voiceOverlay}>
        <VoiceTransactionButton />
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <DockedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: "none",
        tabBarHideOnKeyboard: false,
        lazy: false,
        tabBarStyle: {
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "transparent",
          borderTopWidth: 0,
          borderTopColor: "transparent",
          elevation: 0,
          shadowOpacity: 0,
        },
        sceneStyle: { backgroundColor: Colors.bgCanvas },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Beranda", tabBarIcon: ({ color, focused }) => <Home size={20} color={color} strokeWidth={focused ? 2.4 : 1.9} /> }} />
      <Tabs.Screen name="kantong" options={{ title: "Kantong", tabBarIcon: ({ color, focused }) => <Wallet size={20} color={color} strokeWidth={focused ? 2.4 : 1.9} /> }} />
      <Tabs.Screen name="piutang" options={{ title: "Piutang", tabBarIcon: ({ color, focused }) => <Users size={20} color={color} strokeWidth={focused ? 2.4 : 1.9} /> }} />
      <Tabs.Screen name="statistik" options={{ title: "Statistik", tabBarIcon: ({ color, focused }) => <ChartColumn size={20} color={color} strokeWidth={focused ? 2.4 : 1.9} /> }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "transparent",
    borderTopWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  archBackground: { position: "absolute", top: 0, left: 0 },
  safeAreaBackground: { position: "absolute", top: 68, left: 0, right: 0, bottom: 0, backgroundColor: "#FFFFFF" },
  tabs: { flexDirection: "row", height: 68, paddingHorizontal: 12 },
  voiceSpacer: { width: 80 },
  voiceOverlay: { position: "absolute", top: -32, left: 0, right: 0, alignItems: "center" },
  tabItem: { flex: 1, height: "100%", alignItems: "center", justifyContent: "center", gap: 2 },
  tabLabel: { fontFamily: Fonts.semiBold, fontSize: 11, lineHeight: 13, includeFontPadding: false },
});
