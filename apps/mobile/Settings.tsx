import { showAlert } from "./app-alert";
import { TapScale } from "@hirono/ui/TapScale.native";
import { useState } from "react";
import { changelog } from "@hirono/catalog/changelog";
import { museumEase, useReducedMotion } from "@hirono/ui/motion";
import { Animated, Easing, Modal, ScrollView, StyleSheet, View } from "react-native";
import config from "./app.json";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

import { Avatar, Back, Button, Field, Icon, Text, styles } from "./controls";
import type { Client, Session } from "./api";

export function Settings({
  client,
  session,
  logout,
  version,
  setVersion,
  back,
}: {
  client: Client;
  session: Session;
  logout: () => void;
  version: string | null;
  setVersion: (path: string) => void;
  back: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function updatePhoto() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (selection.canceled) return;
      const { uri } = await manipulateAsync(
        selection.assets[0].uri,
        [{ resize: { width: 512, height: 512 } }],
        { format: SaveFormat.JPEG, compress: 0.85 },
      );
      const form = new FormData();
      form.append("image", new File(uri));
      const { avatarPath } = await client<{ avatarPath: string }>(
        "account/avatar",
        "POST",
        form,
      );
      setVersion(avatarPath);
      setMessage("Profile picture updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function changePassword() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await client("account/password", "POST", {
        password,
        currentPassword,
        confirmPassword: confirm,
      });
      setPassword("");
      setConfirm("");
      setCurrentPassword("");
      showAlert("Password updated", "Sign in again with your new password.");
      logout();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.body, { flexGrow: 1, paddingBottom: 16 }]}
    >
      <Back label="Collection" onPress={back} />
      <View
        style={{
          width: "100%",
          maxWidth: 448,
          alignSelf: "center",
          paddingTop: 36,
        }}
      >
        <TapScale
          accessibilityRole="button"
          accessibilityLabel="Change profile picture"
          disabled={busy}
          onPress={updatePhoto}
          style={{ alignSelf: "center", borderWidth: 1, borderRadius: 58 }}
        >
          <Avatar
            username={session.username}
            token={session.token}
            version={version}
            size={112}
          />
          <View
            style={{
              position: "absolute",
              bottom: -4,
              right: -4,
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: "#111",
              alignItems: "center",
              justifyContent: "center",
              borderColor: "white",
              borderWidth: 3,
            }}
          >
            <Icon name="camera" color="white" />
          </View>
        </TapScale>
        <View
          style={{ marginTop: 40, borderTopWidth: 1, borderColor: "#e6e6e6" }}
        >
          {[
            ["Username", session.username],
            ["Password", "••••••••••••"],
          ].map(([label, value]) => (
            <View
              key={label}
              style={[styles.spread, styles.line, { minHeight: 56 }]}
            >
              <Text style={styles.small}>{label}</Text>
              <Text
                style={{
                  fontFamily: "BarlowBold",
                  letterSpacing: label === "Password" ? 2 : 0,
                }}
              >
                {value}
              </Text>
            </View>
          ))}
        </View>
        <View style={{ marginTop: 32, gap: 12 }}>
          {!editing ? (
            <Button
              label="Change password"
              selected
              onPress={() => {
                setEditing(true);
                setError("");
                setMessage("");
              }}
            />
          ) : (
            <>
              <Text style={styles.label}>Current password</Text>
              <Field
                accessibilityLabel="Current password"
                secureTextEntry
                autoComplete="current-password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
              />
              <Text style={styles.small}>
                Changing your password signs you out on all devices.
              </Text>
              <Text style={styles.label}>New password</Text>
              <Field
                accessibilityLabel="New password"
                secureTextEntry
                autoComplete="new-password"
                value={password}
                onChangeText={setPassword}
              />
              <Text style={[styles.label, { marginTop: 8 }]}>
                Confirm password
              </Text>
              <Field
                accessibilityLabel="Confirm password"
                secureTextEntry
                value={confirm}
                onChangeText={setConfirm}
              />
              <Text
                accessibilityLiveRegion="polite"
                style={{ minHeight: 20, color: "#c91524", fontSize: 12 }}
              >
                {error}
              </Text>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Cancel"
                    disabled={busy}
                    onPress={() => {
                      setEditing(false);
                      setCurrentPassword("");
                      setPassword("");
                      setConfirm("");
                      setError("");
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label={busy ? "Saving…" : "Save password"}
                    selected
                    disabled={busy || !currentPassword || !password || !confirm}
                    onPress={changePassword}
                  />
                </View>
              </View>
            </>
          )}
          {!editing && !!error && (
            <Text accessibilityLiveRegion="polite" style={{ color: "#c91524" }}>
              {error}
            </Text>
          )}
          {!!message && (
            <Text accessibilityLiveRegion="polite" style={{ color: "#177245" }}>
              {message}
            </Text>
          )}
        </View>
        <ChangelogLink />
      </View>
      <View style={{ flexGrow: 1, alignItems: "flex-end", justifyContent: "flex-end", paddingTop: 32 }}>
        <Text accessibilityLabel={`App version ${config.expo.version}`} style={{ fontSize: 11, color: "#767676" }}>
          v{config.expo.version}
        </Text>
      </View>
    </ScrollView>
  );
}

function ChangelogLink() {
  const [history, setHistory] = useState(false);
  const reduced = useReducedMotion();
  const [dialog] = useState(() => new Animated.Value(0));
  const [backdrop] = useState(() => new Animated.Value(0));
  function animateDialog(open: boolean) {
    const duration = reduced ? 0 : open ? 100 : 90;
    const easeIn = Easing.bezier(0.42, 0, 1, 1);
    Animated.parallel([
      Animated.timing(dialog, {
        toValue: Number(open),
        duration,
        easing: open ? museumEase : easeIn,
        useNativeDriver: true,
      }),
      Animated.timing(backdrop, {
        toValue: Number(open),
        duration,
        easing: open ? Easing.bezier(0, 0, 0.58, 1) : easeIn,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished && !open) setHistory(false);
    });
  }
  return <>
    <TapScale accessibilityRole="button" onPress={() => setHistory(true)}
      style={{ alignSelf: "flex-start", marginTop: 20, borderBottomWidth: 1, borderColor: "#bdbdbd" }}>
      <Text style={{ fontFamily: "BarlowBold", fontSize: 10, lineHeight: 15, color: "#666" }}>Changelog</Text>
    </TapScale>
    <Modal
      visible={history}
      animationType="none"
      onShow={() => animateDialog(true)}
      transparent
      onRequestClose={() => animateDialog(false)}
    >
      <View
        style={{
          flex: 1,

          justifyContent: "center",
          padding: 20,
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.58)", opacity: backdrop },
          ]}
        />
        <Animated.View
          style={{
            opacity: dialog,
            transform: [
              {
                translateY: dialog.interpolate({
                  inputRange: [0, 1],
                  outputRange: [4, 0],
                }),
              },
              {
                scale: dialog.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.99, 1],
                }),
              },
            ],
            maxHeight: "95%",
            backgroundColor: "white",
            borderWidth: 1,
          }}
        >
          <View
            style={[
              styles.spread,
              styles.line,
              { paddingHorizontal: 24, paddingVertical: 16 },
            ]}
          >
            <Text style={styles.title}>Changelog</Text>
            <TapScale
              accessibilityLabel="Close changelog"
              onPress={() => animateDialog(false)}
              style={{ padding: 12 }}
            >
              <Icon name="x" size={20} />
            </TapScale>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 24 }}>
            {changelog.map((entry) => (
              <View
                key={entry.date}
                style={[styles.line, { paddingVertical: 24, gap: 20 }]}
              >
                <Text style={styles.label}>
                  {new Date(entry.date + "T12:00:00").toLocaleDateString(
                    "en-GB",
                    { day: "numeric", month: "long", year: "numeric" },
                  )}{" "}
                  {entry.status === "unreleased" ? " · Unreleased" : ""}
                </Text>
                {entry.updates.map((u) => (
                  <View key={u.title}>
                    <Text style={{ fontFamily: "BarlowBold" }}>
                      {u.title}
                    </Text>
                    <Text
                      style={[
                        styles.small,
                        { marginTop: 4, lineHeight: 19 },
                      ]}
                    >
                      {u.description}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  </>;
}
