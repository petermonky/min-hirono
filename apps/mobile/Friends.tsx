import { report } from "./app-alert";
import { TapScale } from "@hirono/ui/TapScale.native";
import { useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import type { Client } from "./api";
import {
  Avatar,
  Back,
  Button,
  Icon,
  Progress,
  Search,
  Text,
  styles,
} from "./controls";

type Person = {
  username: string;
  avatar_path: string | null;
  ownedCount: number;
};
type Invitation = Person & { id: string };
type Match = Person & {
  relationship: "friend" | "incoming" | "outgoing" | "none";
};
export type Directory = {
  avatarPath: string | null;
  friends: Person[];
  invitations: Invitation[];
};

export function Friends({
  total,
  directory,
  directoryFailed,
  refreshing,
  refresh,
  refreshDirectory,
  client,
  token,
  open,
  back,
}: {
  total: number;
  directory: Directory | null;
  directoryFailed: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
  refreshDirectory: () => Promise<boolean>;
  client: Client;
  token: string;
  open: (name: string) => void;
  back: () => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Match[]>([]);
  const [revision, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const term = query.trim();
    const timer = setTimeout(async () => {
      try {
        const data =
          term.length >= 2
            ? await client<{ users: Match[] }>(
                "friends/search?q=" + encodeURIComponent(term),
              )
            : { users: [] };
        if (active) {
          setResults(data.users);
          setSearching(false);
        }
      } catch (e) {
        if (active) {
          setSearching(false);
          report(e);
        }
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, client, revision]);
  async function invite(method: string, payload: object) {
    setBusy(true);
    try {
      await client("friends/invites", method, payload);
      await refreshDirectory();
      reload((n) => n + 1);
    } catch (e) {
      report(e);
    } finally {
      setBusy(false);
    }
  }
  function profile(p: Person, trailing: React.ReactNode) {
    return (
      <View style={[styles.row, styles.line, { paddingVertical: 20, gap: 16 }]}>
        <Avatar username={p.username} token={token} version={p.avatar_path} />
        <View style={{ flex: 1, gap: 12 }}>
          <View style={styles.spread}>
            <Text style={{ fontFamily: "BarlowBold" }}>{p.username}</Text>
            {trailing}
          </View>
          <Progress owned={p.ownedCount} total={total} />
        </View>
      </View>
    );
  }
  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            await refresh();
            reload((n) => n + 1);
          }}
        />
      }
      stickyHeaderIndices={[1]}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.body}
    >
      <Back label="Collection" onPress={back} />
      <View
        style={{
          paddingTop: 28,
          paddingBottom: 20,
          backgroundColor: "white",
        }}
      >
        <Text style={[styles.title, { marginBottom: 20 }]}>Friends</Text>
        <Search
          placeholder="Search for a user…"
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setResults([]);
            setSearching(v.trim().length >= 2);
          }}
        />
      </View>
      <View>
        {directoryFailed && (
          <>
            <Text style={{ color: "#c91524" }}>
              Could not load your friends.
            </Text>
            <Button label="Retry" onPress={refresh} />
          </>
        )}
        {!!query.trim() && (
          <View style={{ marginBottom: 32 }}>
            <Text style={styles.label}>Search results</Text>
            {results.length === 0 && (
              <Text style={[styles.small, { paddingVertical: 20 }]}>
                {query.trim().length < 2
                  ? "Type at least 2 characters."
                  : searching
                    ? "Searching…"
                    : "No users found."}
              </Text>
            )}
            {results.map((p) => (
              <TapScale
                key={p.username}
                accessibilityRole="button"
                disabled={
                  busy || ["incoming", "outgoing"].includes(p.relationship)
                }
                onPress={() =>
                  p.relationship === "friend"
                    ? open(p.username)
                    : invite("POST", { username: p.username })
                }
              >
                {profile(
                  p,
                  p.relationship === "friend" ? (
                    <Icon name="chevron" rotate="-90deg" />
                  ) : p.relationship === "none" ? (
                    <Icon name="plus" />
                  ) : (
                    <Text style={styles.label}>
                      {p.relationship === "incoming"
                        ? "Invite received"
                        : "Invited"}
                    </Text>
                  ),
                )}
              </TapScale>
            ))}
          </View>
        )}
        {!!directory?.invitations.length && (
          <View style={{ marginBottom: 32 }}>
            <Text style={styles.label}>Invites</Text>
            {directory.invitations.map((p) => (
              <View key={p.id}>
                {profile(
                  p,
                  <View style={styles.row}>
                    {["accept", "reject"].map((action) => (
                      <TapScale
                        accessibilityRole="button"
                        key={action}
                        accessibilityLabel={
                          action + " invite from " + p.username
                        }
                        disabled={busy}
                        onPress={() => invite("PATCH", { id: p.id, action })}
                        style={{
                          minWidth: 32,
                          minHeight: 44,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <Icon name={action === "accept" ? "check" : "x"} />
                      </TapScale>
                    ))}
                  </View>,
                )}
              </View>
            ))}
          </View>
        )}
        <Text style={[styles.label, { marginTop: 8, marginBottom: 8 }]}>
          Current friends
        </Text>
        <View style={{ borderTopWidth: 1, borderColor: "#e6e6e6" }}>
          {directory?.friends.map((p) => (
            <TapScale
              key={p.username}
              accessibilityRole="button"
              accessibilityLabel={"View " + p.username + "’s collection"}
              onPress={() => open(p.username)}
            >
              {profile(p, <Icon name="chevron" rotate="-90deg" />)}
            </TapScale>
          ))}
          {directory && !directory.friends.length && (
            <Text style={[styles.line, { paddingVertical: 32, color: "#666" }]}>
              No friends yet.
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
