import { TapScale } from "@hirono/ui/TapScale.native";
import { createContext, useContext, useState, type ReactNode } from "react";
import {
  Alert,
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from "react-native";
import { useTransition } from "@hirono/ui/motion";
import { url } from "./api";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro resolves bundled native assets from static paths. */
export const fonts = {
  Barlow: require("./assets/fonts/Barlow-400.ttf"),
  BarlowMedium: require("./assets/fonts/Barlow-500.ttf"),
  BarlowBold: require("./assets/fonts/Barlow-700.ttf"),
  BarlowBlack: require("./assets/fonts/Barlow-900.ttf"),
};
const icons = {
  search: require("./assets/icons/search.png"),
  chevron: require("./assets/icons/chevron.png"),
  arrow: require("./assets/icons/arrow.png"),
  filter: require("./assets/icons/filter.png"),
  x: require("./assets/icons/x.png"),
  check: require("./assets/icons/check.png"),
  plus: require("./assets/icons/plus.png"),
  info: require("./assets/icons/info.png"),
  user: require("./assets/icons/user.png"),
  friends: require("./assets/icons/friends.png"),
  camera: require("./assets/icons/camera.png"),
  settings: require("./assets/icons/settings.png"),
  logout: require("./assets/icons/logout.png"),
};
const chevronEase = Easing.bezier(0.4, 0, 0.2, 1);
export type IconName = keyof typeof icons;
export function Icon({
  name,
  size = 16,
  rotate = "0deg",
  color = "#111",
}: {
  name: IconName;
  size?: number;
  rotate?: string;
  color?: string;
}) {
  const turn = useTransition(parseFloat(rotate), 300, chevronEase);
  return (
    <Animated.Image
      accessible={false}
      source={icons[name]}
      style={{
        width: size,
        height: size,
        tintColor: color,
        transform: [
          {
            rotate: turn.interpolate({
              inputRange: [0, 180],
              outputRange: ["0deg", "180deg"],
            }),
          },
        ],
      }}
    />
  );
}
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "white" },
  body: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 80 },
  title: {
    fontFamily: "BarlowBold",
    fontSize: 20,
    lineHeight: 22,
    letterSpacing: -0.7,
  },
  sub: {
    fontFamily: "BarlowBold",
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.45,
  },
  label: {
    fontFamily: "BarlowBold",
    fontSize: 10,
    lineHeight: 14,
    textTransform: "uppercase",
    color: "#666",
  },
  small: { fontSize: 12, color: "#666" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  spread: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  line: { borderColor: "#e6e6e6", borderBottomWidth: 1 },
  input: {
    height: 56,
    paddingHorizontal: 16,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: "#bdbdbd",
    fontFamily: "Barlow",
    fontSize: 14,
    color: "#111",
  },
});
export function Text({ style, ...props }: TextProps) {
  return (
    <RNText
      {...props}
      style={[
        { fontFamily: "Barlow", color: "#111", includeFontPadding: false },
        style,
      ]}
    />
  );
}
export function Logo({ size }: { size: number }) {
  return (
    <Image
      accessibilityLabel="your hirono"
      source={require("../web/public/brand/hirono-head.png")}
      resizeMode="contain"
      style={{ width: size, height: size }}
    />
  );
}
export function Header({
  home,
  children,
}: {
  home: () => void;
  children?: ReactNode;
}) {
  return (
    <View
      style={[
        styles.spread,
        styles.line,
        { height: 64, paddingHorizontal: 20, backgroundColor: "white" },
      ]}
    >
      <TapScale
        accessibilityRole="button"
        accessibilityLabel="Your hirono home"
        onPress={home}
        hitSlop={6}
      >
        <Logo size={36} />
      </TapScale>
      {children}
    </View>
  );
}
export function Back({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <TapScale
      accessibilityRole="button"
      accessibilityLabel={"Back to " + label}
      onPress={onPress}
      style={[styles.row, { alignSelf: "flex-start", minHeight: 44, gap: 12 }]}
    >
      <Icon name="arrow" rotate="180deg" />
      <Text style={styles.label}>{label}</Text>
    </TapScale>
  );
}
export function Progress({
  owned,
  total,
  upcoming = false,
  complete = false,
}: {
  owned: number;
  total: number;
  upcoming?: boolean;
  complete?: boolean;
}) {
  const pct = total ? Math.round((owned / total) * 100) : 0;
  return (
    <View>
      <View style={[styles.spread, { marginBottom: 12 }]}>
        <Text style={styles.small}>
          {upcoming ? "Not counted yet" : owned + " / " + total + " collected"}
        </Text>
        <Text style={{ fontFamily: "BarlowBold", fontSize: 12 }}>
          {upcoming ? "—" : complete && pct === 100 ? "Complete" : pct + "%"}
        </Text>
      </View>
      <Bar percent={upcoming ? 0 : pct} />
    </View>
  );
}
export function Bar({ percent }: { percent: number }) {
  const fill = useTransition(percent, 300);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={{ height: 5, backgroundColor: "#dedede", overflow: "hidden" }}
    >
      <Animated.View
        style={{
          height: 5,
          backgroundColor: "#e60012",
          transformOrigin: "left center",
          transform: [{ scaleX: Animated.divide(fill, 100) }],
        }}
      />
    </View>
  );
}
export function Button({
  label,
  onPress,
  selected,
  disabled,
  icon,
  badge,
  count,
  pill,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  icon?: IconName;
  badge?: number;
  count?: number;
  pill?: boolean;
}) {
  const labelStyle = [
    styles.label,
    { fontSize: 14, lineHeight: 20, color: selected ? "white" : "#111" },
  ];
  return (
    <TapScale
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? undefined : `${label} (${count})`}
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.row,
        {
          paddingHorizontal: 16,
          minWidth: pill ? 92 : undefined,
          minHeight: 44,
          justifyContent: "center",
          borderWidth: 1,
          borderColor: "#111",
          backgroundColor: selected ? "#111" : "white",
          opacity: disabled ? 0.48 : 1,
        },
      ]}
    >
      {icon && <Icon name={icon} color={selected ? "white" : "#111"} />}
      <Text style={labelStyle}>{label}</Text>
      {count !== undefined && <Text style={labelStyle}>({count})</Text>}
      {!!badge && (
        <View
          style={{
            width: 20,
            height: 20,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#e60012",
          }}
        >
          <Text
            style={{ fontFamily: "BarlowBold", fontSize: 9, color: "white" }}
          >
            {badge}
          </Text>
        </View>
      )}
    </TapScale>
  );
}
export function Field({ style, ...props }: TextInputProps) {
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      autoCapitalize="none"
      underlineColorAndroid="transparent"
      placeholderTextColor="#8d8d8d"
      accessibilityLabel={props.placeholder}
      {...props}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={[styles.input, style, focus && { borderColor: "#2563eb" }]}
    />
  );
}
export function Search(props: TextInputProps) {
  return (
    <View style={{ flexGrow: 1, flexShrink: 1 }}>
      <Field {...props} style={{ height: 44, paddingLeft: 48, fontSize: 14 }} />
      <View
        pointerEvents="none"
        style={{ position: "absolute", left: 16, top: 12 }}
      >
        <Icon name="search" size={20} color="#666" />
      </View>
    </View>
  );
}
export const AvatarRefresh = createContext(0);

export function Avatar({
  username,
  token,
  version,
  size = 48,
}: {
  username: string;
  token: string;
  version: string | null;
  size?: number;
}) {
  const uri = url(
    "/api/account/avatar?username=" +
      encodeURIComponent(username) +
      (version ? "&v=" + encodeURIComponent(version) : ""),
  );
  const imageKey = useContext(AvatarRefresh) + ":" + uri;
  const [failed, setFailed] = useState("");
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: size >= 48 ? 1 : 0,
        borderColor: "#e6e6e6",
        backgroundColor: "white",
      }}
    >
      <Icon name="user" size={size >= 112 ? 44 : size >= 80 ? 32 : 20} />
      {!!version && failed !== imageKey && (
        <Image
          key={imageKey}
          source={{ uri, cache: "force-cache", headers: { Authorization: "Bearer " + token } }}
          onError={() => setFailed(imageKey)}
          style={{ width: size, height: size, position: "absolute" }}
        />
      )}
    </View>
  );
}
export function report(error: unknown) {
  Alert.alert(
    "Your hirono",
    error instanceof Error ? error.message : "Please try again.",
  );
}
