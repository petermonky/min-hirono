"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Animated,
  Image,
  nativeDriver,
  Pressable,
  Text,
  View,
} from "./primitives";

import { heartOff, heartOn } from "./hearts";
import { museumEase, useReducedMotion, useTransition } from "./motion";

type Props = {
  name: string;
  artwork: ReactNode;
  rarity: string;
  odds: string | null;
  owned: boolean;
  wishlisted: boolean;
  upcoming?: boolean;
  savingOwned?: boolean;
  savingWishlist?: boolean;
  onOwnership?: () => void;
  onWishlist?: () => void;
};

export function CollectibleCard(p: Props) {
  const reduced = useReducedMotion();
  const [lift] = useState(() => new Animated.Value(0));
  useEffect(() => () => lift.stopAnimation(), [lift]);
  const heart = useTransition(Number(p.wishlisted), 150);
  const opacity = useTransition(p.onOwnership && !p.owned ? 0.5 : 1, 200);
  function toggleOwned() {
    p.onOwnership?.();
    if (reduced || nativeDriver) return;
    lift.setValue(0);
    Animated.sequence(
      [-2, 0].map((toValue) =>
        Animated.timing(lift, {
          toValue,
          duration: 90,
          easing: museumEase,
          useNativeDriver: nativeDriver,
          isInteraction: false,
        }),
      ),
    ).start();
  }
  const label = p.upcoming
    ? "coming soon"
    : p.owned
      ? "owned, mark as missing"
      : "missing, mark as owned";
  const content = (
    <>
      <View
        style={{
          aspectRatio: 1,
          borderWidth: 1,
          borderColor: p.owned ? "#111" : "transparent",
          overflow: "hidden",
          backgroundColor: "#f6f6f6",
        }}
      >
        <Animated.View style={{ flex: 1, opacity }}>{p.artwork}</Animated.View>
        {p.rarity !== "standard" && (
          <Text
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              paddingHorizontal: 8,
              paddingVertical: 6,
              fontFamily: nativeDriver ? "BarlowBold" : "Barlow",
              textTransform: "uppercase",
              backgroundColor: "#111",
              color: "white",
              fontSize: 9,
            }}
          >
            {p.rarity === "secret" ? "✦ Secret" : "Special"}
          </Text>
        )}
        {p.odds && (
          <Text
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              backgroundColor: "white",
              paddingHorizontal: 8,
              paddingVertical: 6,
              color: "#666",
              fontFamily: nativeDriver ? "BarlowBold" : "Barlow",
              fontSize: 10,
            }}
          >
            {p.odds}
          </Text>
        )}
      </View>
      <Text
        numberOfLines={1}
        style={{
          marginTop: 12,
          color: "#111111",
          fontFamily: nativeDriver ? "BarlowBold" : "Barlow",
          fontSize: 12,
          fontWeight: nativeDriver ? "normal" : "600",
        }}
      >
        {p.name}
      </Text>
    </>
  );
  return (
    <View>
      {p.onOwnership ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={p.name + ", " + label}
          accessibilityState={{ selected: p.owned, busy: p.savingOwned }}
          disabled={p.upcoming || p.savingOwned}
          onPress={toggleOwned}
        >
          <Animated.View style={{ transform: [{ translateY: lift }] }}>
            {content}
          </Animated.View>
        </Pressable>
      ) : (
        content
      )}
      {(p.onWishlist || p.wishlisted) && (
        <Pressable
          accessibilityRole={p.onWishlist ? "button" : "image"}
          accessibilityLabel={
            p.onWishlist
              ? (p.wishlisted ? "Remove " : "Wishlist ") + p.name
              : "On wishlist"
          }
          accessibilityState={{
            selected: p.wishlisted,
            busy: p.savingWishlist,
          }}
          disabled={!p.onWishlist || p.savingWishlist}
          onPress={p.onWishlist}
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Animated.View
            style={{
              position: "absolute",
              opacity: heart.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 0],
              }),
            }}
          >
            <Image
              alt=""
              accessible={false}
              source={heartOff}
              style={{ width: 24, height: 24 }}
            />
          </Animated.View>
          <Animated.Image
            accessible={false}
            source={heartOn}
            style={{ width: 24, height: 24, opacity: heart }}
          />
        </Pressable>
      )}
    </View>
  );
}
