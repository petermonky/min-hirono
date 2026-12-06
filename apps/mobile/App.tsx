import { TapScale } from "@hirono/ui/TapScale.native";
import { ScreenStack, ScreenStackItem } from "react-native-screens";
import Reanimated, {
  Easing as UIEasing,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { museumEase, useReducedMotion, useTransition } from "@hirono/ui/motion";
import { useFonts } from "expo-font";
import { FriendCache } from "@hirono/catalog/friend-cache";
import { changelog } from "@hirono/catalog/changelog";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  BackHandler,
  Pressable,
  ScrollView,
  Modal,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  ApiError,
  persist,
  request,
  restore,
  type Client,
  type Session,
} from "./api";
import {
  Avatar,
  AvatarRefresh,
  Button,
  Field,
  Header,
  Icon,
  Logo,
  Text,
  fonts,
  report,
  styles,
} from "./controls";
import { Collection } from "./Collection";
import { useSessionLoad } from "./use-session-load";
import { Friends, type Directory } from "./Friends";
import { useCatalog } from "./use-catalog";
import { useReleaseUpdate } from "./use-release-update";
import { Settings } from "./Settings";

function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function login() {
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const session = await request<Session>("session", undefined, "POST", {
        username: username.trim(),
        password,
      });
      if (!session.token)
        throw new Error("The web server needs the Android session update.");
      await persist(session);
      onLogin(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "center",
        paddingHorizontal: 20,
        paddingVertical: 56,
      }}
    >
      <View style={{ width: "100%", maxWidth: 448, alignSelf: "center" }}>
        <View style={{ alignItems: "center", marginBottom: 40 }}>
          <Logo size={48} />
        </View>
        <Text style={[styles.label, { marginBottom: 12 }]}>Username</Text>
        <Field
          accessibilityLabel="Username"
          value={username}
          onChangeText={setUsername}
          autoComplete="username"
        />
        <Text style={[styles.label, { marginTop: 20, marginBottom: 12 }]}>
          Password
        </Text>
        <Field
          accessibilityLabel="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          onSubmitEditing={login}
        />
        <Text
          accessibilityLiveRegion="polite"
          style={{
            minHeight: 20,
            marginTop: 12,
            marginBottom: 20,
            color: "#c91524",
            fontSize: 12,
          }}
        >
          {error}
        </Text>
        <Button
          label={busy ? "Signing in…" : "Sign in"}
          onPress={login}
          selected
          disabled={busy}
        />
      </View>
    </ScrollView>
  );
}
function Museum({ session, logout }: { session: Session; logout: () => void }) {
  const { catalog, failed, refresh: refreshCatalog } = useCatalog();
  const [screen, navigate] = useState("Collection");
  const [avatarRefresh, setAvatarRefresh] = useState(0);
  const [avatarVersion, setAvatarVersion] = useState<string>();
  const [menu, setMenu] = useState(false);
  const labels = useTransition(Number(menu), 150);
  const [history, setHistory] = useState(false);
  const reduced = useReducedMotion();
  const trayStyle = useAnimatedStyle(() => ({
    height: withTiming(menu ? 240 : 48, {
      duration: reduced ? 0 : 200,
      easing: UIEasing.bezier(0, 0, 0.58, 1),
    }),
  }));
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
  const pageProps = {
    style: StyleSheet.absoluteFill,
    activityState: 2,
    stackAnimation: reduced ? "none" : "fade",
    headerConfig: { hidden: true },
    contentStyle: styles.page,
    nativeBackButtonDismissalEnabled: false,
  } as const;
  const [friend, open] = useState("");
  const client: Client = useCallback(
    async <T,>(path: string, method?: string, payload?: unknown) => {
      try {
        return await request<T>(path, session.token, method, payload);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) logout();
        throw e;
      }
    },
    [session.token, logout],
  );
  const [friendCache] = useState(() => new FriendCache());
  const loadDirectory = useCallback(
    () => client<Directory>("friends").then(data => {
      friendCache.retain(data.friends);
      open(current => data.friends.some(person => person.username === current) ? current : "");
      return data;
    }),
    [client, friendCache],
  );
  const directory = useSessionLoad(loadDirectory);
  const refreshSession = async () => {
    const [, updated] = await Promise.all([
      refreshCatalog(),
      directory.refresh(),
    ]);
    setAvatarRefresh((value) => value + 1);
    if (updated)
      setAvatarVersion((current) =>
        current === avatarVersion ? undefined : current,
      );
  };
  const ownAvatar = avatarVersion ?? directory.data?.avatarPath ?? null;
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (menu) {
          setMenu(false);
          return true;
        }
        if (friend) {
          open("");
          return true;
        }
        if (screen !== "Collection") {
          navigate("Collection");
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [friend, screen, menu]);
  if (!catalog)
    return (
      <ScreenStackItem screenId="catalog-loading" {...pageProps}>
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            gap: 12,
          }}
        >
          {failed ? (
            <>
              <Text>Could not load the catalog.</Text>
              <Button label="Retry" onPress={refreshCatalog} />
            </>
          ) : (
            <ActivityIndicator />
          )}
        </View>
      </ScreenStackItem>
    );
  return (
    <AvatarRefresh.Provider value={avatarRefresh}>
      <ScreenStackItem
        pointerEvents={screen === "Collection" ? "auto" : "none"}
        screenId="collection"
        {...pageProps}
      >
        <Collection
          catalog={catalog}
          refreshCatalog={refreshSession}
          client={client}
        />
        {menu && (
          <Pressable
            accessibilityLabel="Dismiss account actions"
            onPress={() => setMenu(false)}
            style={{ position: "absolute", inset: 0 }}
          />
        )}
        <Reanimated.View
          pointerEvents="box-none"
          style={[
            {
              width: menu ? 160 : 48,
              overflow: "hidden",
              position: "absolute",
              right: 20,
              bottom: 20,
              alignItems: "flex-end",
            },
            trayStyle,
          ]}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              width: 48,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: "#111",
              backgroundColor: "white",
            }}
          />
          <Animated.View
            pointerEvents={menu ? "auto" : "none"}
            importantForAccessibility={menu ? "auto" : "no-hide-descendants"}
            style={{
              position: "absolute",
              bottom: 48,
              right: 0,
              opacity: labels,
            }}
          >
            {(["Changelog", "Log out", "Settings", "Friends"] as const).map(
              (label, index) => (
                <TapScale
                  key={label}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  style={{
                    height: 48,
                    width: 160,
                    flexDirection: "row",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: 12,
                  }}
                  onPress={() => {
                    setMenu(false);
                    if (label === "Changelog") setHistory(true);
                    else if (label === "Log out") logout();
                    else navigate(label);
                  }}
                >
                  <Text
                    style={{
                      backgroundColor: "#111",
                      color: "white",
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      fontSize: 12,
                    }}
                  >
                    {label}
                  </Text>
                  <View style={{ width: 48, alignItems: "center" }}>
                    <Icon
                      name={
                        (["info", "logout", "settings", "friends"] as const)[
                          index
                        ]
                      }
                      size={20}
                    />
                  </View>
                </TapScale>
              ),
            )}
          </Animated.View>
          <TapScale
            accessibilityRole="button"
            accessibilityLabel="Account actions"
            accessibilityState={{ expanded: menu }}
            onPress={() => setMenu(!menu)}
            style={{
              position: "absolute",
              right: 0,
              bottom: 0,
              height: 48,
              width: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Avatar
              username={session.username}
              token={session.token}
              version={ownAvatar}
              size={36}
            />
          </TapScale>
        </Reanimated.View>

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
      </ScreenStackItem>
      {screen !== "Collection" && (
        <ScreenStackItem
          pointerEvents={friend ? "none" : "auto"}
          key={screen}
          screenId={screen}
          {...pageProps}
        >
          <Header
            home={() => {
              open("");
              navigate("Collection");
            }}
          />
          {screen === "Settings" ? (
            <Settings
              version={ownAvatar}
              setVersion={setAvatarVersion}
              session={session}
              client={client}
              logout={logout}
              back={() => navigate("Collection")}
            />
          ) : (
            <Friends
              directory={directory.data}
              directoryFailed={directory.failed}
              refreshing={directory.loading}
              refresh={refreshSession}
              refreshDirectory={directory.refresh}
              total={catalog.releasedIds.size}
              client={client}
              token={session.token}
              open={open}
              back={() => navigate("Collection")}
            />
          )}
        </ScreenStackItem>
      )}
      {!!friend && (
        <ScreenStackItem
          key={friend}
          screenId={"friend/" + friend}
          {...pageProps}
        >
          <Header
            home={() => {
              open("");
              navigate("Collection");
            }}
          />
          <Collection
            catalog={catalog}
            refreshCatalog={refreshSession}
            friendAvatar={
              directory.data?.friends.find((p) => p.username === friend)
                ?.avatar_path ?? null
            }
            friendCache={friendCache}
            friend={friend}
            token={session.token}
            client={client}
            back={() => open("")}
          />
        </ScreenStackItem>
      )}
    </AvatarRefresh.Provider>
  );
}
export default function App() {
  useReleaseUpdate();
  const [fontReady, fontError] = useFonts(fonts);
  const [session, setSession] = useState<Session | null>(null);
  const reduced = useReducedMotion();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    restore()
      .then(setSession)
      .catch(report)
      .finally(() => setLoading(false));
  }, []);
  const logout = useCallback(() => {
    persist(null)
      .then(() => setSession(null))
      .catch(report);
  }, []);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page}>
        <View style={styles.page}>
          <StatusBar barStyle="dark-content" />
          {loading || (!fontReady && !fontError) ? (
            <ActivityIndicator />
          ) : (
            <ScreenStack style={styles.page}>
              {session ? (
                <Museum
                  key={session.username}
                  session={session}
                  logout={logout}
                />
              ) : (
                <ScreenStackItem
                  screenId="login"
                  style={StyleSheet.absoluteFill}
                  activityState={2}
                  stackAnimation={reduced ? "none" : "fade"}
                  replaceAnimation="push"
                  headerConfig={{ hidden: true }}
                  contentStyle={styles.page}
                >
                  <Login onLogin={setSession} />
                </ScreenStackItem>
              )}
            </ScreenStack>
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
