import { report } from "./app-alert";
import Animated, {
  Easing,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { TapScale } from "@hirono/ui/TapScale.native";
import { memo, useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  AppState,
  Modal,
  FlatList,
  Image,
  Linking,
  useWindowDimensions,
  View,
} from "react-native";
import {
  type Release,
  filterCollection,
  type Category,
  type OwnershipFilter,
} from "@hirono/catalog";
import { panelMotion } from "@hirono/ui/panel-motion";
import { SlidePanel } from "./SlidePanel";
import { useReducedMotion } from "@hirono/ui/motion";
import { CollectibleCard } from "@hirono/ui";
import {
  Avatar,
  Back,
  Bar,
  Button,
  Header,
  Icon,
  Progress,
  Search,
  Text,
  styles,
} from "./controls";
import type { FriendCache } from "@hirono/catalog/friend-cache";
import { ApiError, url, type Client } from "./api";

import {
  applySavedUpdate,
  ItemWrites,
  itemUpdate,
  type ItemField,
  type CollectionUpdate,
  type Saved,
} from "./collection-update";

function ConfirmationButton({ label, destructive, onPress }: {
  label: string;
  destructive?: boolean;
  onPress: () => void;
}) {
  return (
    <TapScale accessibilityRole="button" onPress={onPress} style={{
      flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: destructive ? "#c91524" : "#111",
      backgroundColor: destructive ? "#c91524" : "white",
    }}>
      <Text style={{ fontFamily: "BarlowBold", fontSize: 12, lineHeight: 16, color: destructive ? "white" : "#111" }}>
        {label}
      </Text>
    </TapScale>
  );
}

function FilterControls({
  query,
  search,
  count,
  children,
}: {
  query: string;
  search: (value: string) => void;
  count: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <View style={styles.row}>
        <Search
          placeholder="Search collection…"
          value={query}
          onChangeText={search}
        />
        <Button
          label={open ? "Done" : "Filters"}
          badge={open ? 0 : count}
          icon="filter"
          selected={open}
          onPress={() => setOpen((value) => !value)}
        />
      </View>
      <SlidePanel open={open} gap={panelMotion.filterGap} premeasure>
        {() => children}
      </SlidePanel>
    </>
  );
}

function FilterRail({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  const [width, setWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const offset = useSharedValue(0);
  const scroll = useAnimatedScrollHandler((e) => {
    offset.value = e.contentOffset.x;
  });
  const reduced = useReducedMotion();
  const fade = {
    duration: reduced ? 0 : 180,
    easing: Easing.bezier(...panelMotion.curve),
  };
  const left = useAnimatedStyle(() => ({
    opacity: withTiming(Number(offset.value > 1), fade),
  }));
  const right = useAnimatedStyle(() => ({
    opacity: withTiming(
      Number(width > 0 && offset.value < contentWidth - width - 1),
      fade,
    ),
  }));
  return (
    <View>
      <Animated.ScrollView
        horizontal
        accessibilityLabel={label}
        showsHorizontalScrollIndicator={false}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onContentSizeChange={setContentWidth}
        onScroll={scroll}
        scrollEventThrottle={32}
        contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
      >
        {children}
      </Animated.ScrollView>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 4,
            width: 36,
            backgroundImage:
              "linear-gradient(to right, white 18%, transparent)",
          },
          left,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            right: 0,
            top: 0,
            bottom: 4,
            width: 36,
            backgroundImage: "linear-gradient(to left, white 18%, transparent)",
          },
          right,
        ]}
      />
    </View>
  );
}

export const Collection = memo(function Collection({
  catalog,
  refreshCatalog,
  friendAvatar,
  friendCache,
  client,
  friend,
  token,
  back,
}: {
  catalog: { releases: Release[]; releasedIds: Set<string> };
  refreshCatalog: () => Promise<void>;
  client: Client;
  friendCache?: FriendCache;
  friendAvatar?: string | null;
  friend?: string;
  token?: string;
  back?: () => void;
}) {
  const { releases, releasedIds: allReleasedItemIds } = catalog;
  const [saved, renderSaved] = useState<Saved | null>(() => friend && friendCache ? friendCache.peek(friend) ?? null : null);
  const latest = useRef<Saved | null>(null);
  const setSaved = useCallback((value: Saved) => {
    latest.current = value;
    renderSaved(value);
  }, []);
  const writes = useRef<ItemWrites | null>(null);
  useEffect(() => {
    const queue = new ItemWrites(
      async (field, id, value) => {
        await client(
          field === "owned" ? "collection" : "wishlist",
          "PATCH",
          itemUpdate(field, id, value),
        );
      },
      (field, id, value, error) => {
        if (latest.current)
          setSaved(
            applySavedUpdate(latest.current, itemUpdate(field, id, value)),
          );
        report(error);
      },
    );
    writes.current = queue;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") void queue.flush();
    });
    return () => {
      subscription.remove();
      writes.current = null;
      void queue.flush();
    };
  }, [client, setSaved]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [query, search] = useState("");
  const [mode, select] = useState<OwnershipFilter>(friend ? "owned" : "all");
  const [category, setCategory] = useState<Category | "all">("all");
  const [mixed, setMixed] = useState(false);
  const [collapsed, collapse] = useState<string[]>([]);
  const [expanded, expand] = useState<string[]>([]);
  const load = useCallback(async (refresh = false) => {
    if (friend) {
      const fetchItems = () => client<Saved>("friends/" + encodeURIComponent(friend));
      return friendCache ? friendCache.load(friend, fetchItems, refresh) : fetchItems();
    }
    const [a, b] = await Promise.all([
      client<Pick<Saved, "owned">>("collection"),
      client<Pick<Saved, "wishlist">>("wishlist"),
    ]);
    return { ...a, ...b };
  }, [client, friend, friendCache]);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    if (lock.current) return;
    lock.current = true;
    setRefreshing(true);
    setBusy(true);
    try {
      await writes.current?.flush();
      const [data] = await Promise.all([load(true), refreshCatalog()]);
      setSaved(data);
    } catch (e) {
      if (friend && e instanceof ApiError && [403, 404].includes(e.status)) back?.();
      report(e);
    } finally {
      lock.current = false;
      setBusy(false);
      setRefreshing(false);
    }
  }, [load, setSaved, refreshCatalog, friend, back]);
  useEffect(() => {
    let active = true;
    load()
      .then((data) => {
        if (active) setSaved(data);
      })
      .catch((e) => {
        if (active) report(e);
      })
      .finally(() => {
        if (active) {
          lock.current = false;
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [load, setSaved]);
  const toggleItem = useCallback(
    (field: ItemField, id: string) => {
      if (lock.current || friend || !latest.current || !writes.current) return;
      const before = latest.current[field].includes(id);
      setSaved(
        applySavedUpdate(latest.current, itemUpdate(field, id, !before)),
      );
      writes.current.set(field, id, before, !before);
    },
    [friend, setSaved],
  );

  async function clearOwned(
    update: Extract<CollectionUpdate, { all: true } | { itemIds: string[] }>,
  ) {
    if (lock.current || friend || !latest.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await writes.current?.flush();
      const before = latest.current;
      setSaved(applySavedUpdate(before, update));
      try {
        await client("collection", "DELETE", update);
      } catch (error) {
        setSaved(before);
        report(error);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const term = query.trim().toLowerCase();
  const ownedIds = useMemo(() => new Set(saved?.owned), [saved?.owned]);
  const wishlistIds = useMemo(
    () => new Set(saved?.wishlist),
    [saved?.wishlist],
  );
  const rows = useMemo(
    () =>
      filterCollection(releases, {
        query,
        category,
        mixedOnly: mixed,
        ownership: mode,
        owned: ownedIds,
        wishlist: wishlistIds,
      }),
    [releases, query, category, mixed, mode, ownedIds, wishlistIds],
  );
  const modes: OwnershipFilter[] = friend
    ? ["owned", "wishlist"]
    : ["all", "owned", "missing", "wishlist"];
  const categories: (Category | "all")[] = [
    "all",
    "figures",
    "plush",
    "accessories",
    "collaborations",
  ];
  const autoOpen = !!term || mode !== "all";
  const allExpanded =
    rows.length > 0 && rows.every((r) => expanded.includes(r.id));
  const count =
    saved?.owned.filter((id) => allReleasedItemIds.has(id)).length ?? 0;
  const total = allReleasedItemIds.size,
    percent = Math.round((100 * count) / total);
  const list = useRef<FlatList<Row>>(null);
  const [heroHeight, setHeroHeight] = useState(1);
  const scrollY = useSharedValue(0);
  const trackScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const reduced = useReducedMotion();
  const headerVisibility = useDerivedValue(() =>
    withTiming(Number(scrollY.value >= heroHeight), {
      duration: reduced ? 0 : 200,
      easing: Easing.bezier(...panelMotion.curve),
    }),
  );
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerVisibility.value,
    transform: [{ translateY: 4 * (1 - headerVisibility.value) }],
  }));
  const width = useWindowDimensions().width;
  const columns = width >= 640 ? 3 : 2;
  const cellWidth = (width - 40 - (columns - 1) * 12) / columns;
  const activeFilters =
    Number(category !== "all") +
    Number(mixed) +
    Number(!friend && mode !== "all");
  const listData = useMemo<Row[]>(
    () => ["toolbar", "summary", ...(saved ? rows : [])],
    [saved, rows],
  );
  const toggleSeries = useCallback(
    (id: string) => {
      const toggle = autoOpen || friend ? collapse : expand;
      toggle((old) =>
        old.includes(id) ? old.filter((value) => value !== id) : [...old, id],
      );
    },
    [autoOpen, friend],
  );
  function rail<T extends string>(
    label: string,
    options: readonly T[],
    value: T,
    change: (v: T) => void,
  ) {
    return (
      <View>
        <Text style={[styles.label, { fontSize: 9, marginBottom: 8 }]}>
          {label}
        </Text>
        <FilterRail label={label}>
          {options.map((v) => (
            <Button
              key={v}
              pill
              label={v}
              selected={v === value}
              onPress={() => change(v)}
            />
          ))}
        </FilterRail>
      </View>
    );
  }
  const toolbar = (
    <View
      style={[
        styles.line,
        {
          paddingHorizontal: 20,
          paddingVertical: 12,
          backgroundColor: "white",
        },
      ]}
    >
      {friend && (
        <View style={[styles.row, { marginBottom: 12 }]}>
          {modes.map((v) => (
            <Button
              key={v}
              pill
              label={v}
              count={v === "owned" ? count : wishlistIds.size}
              selected={v === mode}
              onPress={() => {
                select(v);
                collapse([]);
              }}
            />
          ))}
        </View>
      )}
      <FilterControls query={query} search={search} count={activeFilters}>
        <View
          style={{
            borderTopWidth: 1,
            borderColor: "#e6e6e6",
            paddingTop: 12,
            gap: 20,
          }}
        >
          {rail("Product type", categories, category, setCategory)}
          {rail(
            "Catalog tag",
            ["All", "Mixed IP"] as const,
            mixed ? "Mixed IP" : "All",
            (v) => setMixed(v === "Mixed IP"),
          )}
          {!friend && rail("Collection", modes, mode, select)}
          {!!activeFilters && (
            <Text
              accessibilityRole="button"
              style={styles.label}
              onPress={() => {
                setCategory("all");
                setMixed(false);
                if (!friend) select("all");
              }}
            >
              Clear filters
            </Text>
          )}
        </View>
      </FilterControls>
    </View>
  );
  return (
    <View style={styles.page}>
      {!friend && (
        <Header
          home={() =>
            list.current?.scrollToOffset({ offset: 0, animated: true })
          }
        >
          <Animated.View
            importantForAccessibility="no-hide-descendants"
            style={[{ width: Math.max(120, width - 176) }, headerStyle]}
          >
            <Progress owned={count} total={total} />
          </Animated.View>
        </Header>
      )}
      <Animated.FlatList<Row>
        ref={list}
        data={listData}
        keyExtractor={(r) => (typeof r === "string" ? r : r.id)}
        windowSize={7}
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        stickyHeaderIndices={[1]}
        keyboardShouldPersistTaps="handled"
        refreshing={refreshing}
        onRefresh={refresh}
        onScroll={friend ? undefined : trackScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={
          friend && token && back ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 24 }}>
              <Back label="Friends" onPress={back} />
              <View style={[styles.row, { paddingVertical: 40, gap: 20 }]}>
                <Avatar username={friend} token={token} version={friendAvatar ?? null} size={80} />
                <View style={{ flex: 1, gap: 16 }}>
                  <Text style={styles.title}>{friend}</Text>
                  <Progress owned={count} total={total} />
                </View>
              </View>
            </View>
          ) : (
            <View
              onLayout={(e) => {
                setHeroHeight(Math.max(1, e.nativeEvent.layout.height));
              }}
              style={[
                styles.line,
                {
                  backgroundColor: "#f6f6f6",
                  paddingHorizontal: 20,
                  paddingVertical: 88,
                },
              ]}
            >
              <View style={[styles.row, { alignItems: "flex-end", gap: 16 }]}>
                <Text
                  style={{
                    fontFamily: "BarlowBlack",
                    fontSize: 40,
                    letterSpacing: -1.8,
                    lineHeight: 40,
                  }}
                >
                  {count}
                  <Text style={{ fontFamily: "BarlowBlack", color: "#8d8d8d" }}>
                    /{total}
                  </Text>
                </Text>
                <Text style={[styles.small, { marginBottom: 4 }]}>
                  collectibles found
                </Text>
              </View>
              <View style={{ marginTop: 24 }}>
                <Bar percent={percent} />
              </View>
              <Text style={[styles.title, { marginTop: 32 }]}>{percent}%</Text>
            </View>
          )
        }
        ListFooterComponent={
          <View style={{ paddingTop: rows.length ? 80 : 0 }}>
            {(!saved || !rows.length) && (
              <View
                style={{
                  marginHorizontal: 20,
                  minHeight: friend ? 256 : 320,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: "#e6e6e6",
                  gap: 12,
                }}
              >
                <Text style={styles.sub}>
                  {!saved
                    ? initialLoading
                      ? "Loading collection…"
                      : "Pull down to retry."
                    : friend
                      ? term || activeFilters
                        ? "No matching items."
                        : mode === "owned"
                          ? "No collected items yet."
                          : "No wishlist items yet."
                      : mode === "wishlist"
                        ? "No wishlist items here."
                        : mode === "missing" && count === total
                          ? "Nothing missing."
                          : "Nothing hiding here."}
                </Text>
                {saved && (
                  <Text style={[styles.small, { textAlign: "center" }]}>
                    {friend && !term && !activeFilters
                      ? mode === "owned"
                        ? friend + " hasn’t marked any items as collected yet."
                        : friend +
                          " hasn’t added anything to their wishlist yet."
                      : mode === "wishlist" && !saved.wishlist.length
                        ? "Tap the hearts on items to build your wishlist."
                        : mode === "missing" && count === total
                          ? "Your museum is complete."
                          : "Try another search or loosen a filter."}
                  </Text>
                )}
                {saved && (!friend || !!term || !!activeFilters) && (
                  <Button
                    label="Clear filters"
                    selected
                    onPress={() => {
                      search("");
                      setMixed(false);
                      setCategory("all");
                      select(friend ? "owned" : "all");
                    }}
                  />
                )}
              </View>
            )}
            {!friend && (
              <View
                style={{
                  marginTop: 20,
                  backgroundColor: "#000",
                  paddingHorizontal: 20,
                  paddingVertical: 40,
                  alignItems: "flex-start",
                }}
              >
                <TapScale
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => setConfirmation({})}
                  style={{
                    backgroundColor: "#e60012",
                    paddingHorizontal: 20,
                    paddingVertical: 15,
                  }}
                >
                  <Text style={[styles.label, { color: "white" }]}>Reset</Text>
                </TapScale>
              </View>
            )}
          </View>
        }
        renderItem={({ item: release, index }) => {
          if (release === "toolbar") return toolbar;
          if (release === "summary")
            return (
              <View
                style={{
                  marginHorizontal: 20,
                  marginTop: friend ? 32 : 56,
                  marginBottom: friend ? 24 : 40,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 12,
                  alignItems: "center",
                }}
              >
                <Text style={[styles.label, { fontFamily: "BarlowMedium" }]}>
                  {rows.length} releases ·{" "}
                  {rows.reduce((n, r) => n + r.visibleItems.length, 0)}{" "}
                  collectibles
                </Text>
                {!friend && !term && !activeFilters && (
                  <Text
                    accessibilityRole="button"
                    onPress={() => {
                      expand(allExpanded ? [] : rows.map((r) => r.id));
                    }}
                    style={[
                      styles.label,
                      {
                        textDecorationLine: "underline",
                        textTransform: "none",
                        fontFamily: "BarlowMedium",
                        marginLeft: 8,
                      },
                    ]}
                  >
                    {allExpanded ? "Collapse all" : "Expand all"}
                  </Text>
                )}
              </View>
            );
          return (
            <SeriesRow
              release={release}
              open={
                autoOpen || friend
                  ? !collapsed.includes(release.id)
                  : expanded.includes(release.id)
              }
              first={index === 2}
              showYear={index === 2 || rows[index - 3]?.year !== release.year}
              toggle={toggleSeries}
              wide={width >= 768}
              cellWidth={cellWidth}
              friend={friend}
              ownedIds={ownedIds}
              wishlistIds={wishlistIds}
              busy={busy}
              toggleItem={toggleItem}
              setConfirmation={setConfirmation}
            />
          );
        }}
      />
      <Modal
        transparent
        animationType="none"
        visible={!!confirmation}
        onRequestClose={() => setConfirmation(null)}
      >
        {confirmation && (
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: "rgba(0,0,0,0.58)",
              padding: 20,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 440,
                borderWidth: 1,
                backgroundColor: "white",
                padding: 24,
              }}
            >
              <View style={styles.spread}>
                <Text style={[styles.title, { flex: 1 }]}>
                  {confirmation.ids
                    ? "Clear " + confirmation.name + "?"
                    : "Reset your entire collection?"}
                </Text>
                <TapScale
                  accessibilityLabel="Close dialog"
                  onPress={() => setConfirmation(null)}
                  accessibilityRole="button"
                  style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#e6e6e6" }}
                >
                  <Icon name="x" />
                </TapScale>
              </View>
              <Text style={[styles.small, { marginTop: 16, fontSize: 14, lineHeight: 20 }]}>
                {confirmation.ids
                  ? "All " +
                    confirmation.ids.length +
                    " collectibles in this release will be marked missing."
                  : "Every collectible will be marked missing. This cannot be undone."}
              </Text>
              <View style={[styles.row, { marginTop: 32 }]}>
                <ConfirmationButton label="Keep it" onPress={() => setConfirmation(null)} />
                <ConfirmationButton
                  label={confirmation.ids ? "Clear release" : "Reset everything"}
                  destructive
                  onPress={() => {
                    setConfirmation(null);
                    void clearOwned(
                      confirmation.ids
                        ? { itemIds: confirmation.ids }
                        : { all: true },
                    );
                  }}
                />
              </View>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
});

type Series = ReturnType<typeof filterCollection>[number];
type Row = "toolbar" | "summary" | Series;
type Confirmation = { name?: string; ids?: string[] };

const releaseActionText = { fontFamily: "BarlowBold", fontSize: 10, lineHeight: 15, color: "#666" };

const SeriesRow = memo(function SeriesRow({
  release,
  open,
  first,
  showYear,
  toggle,
  wide,
  cellWidth,
  friend,
  ownedIds,
  wishlistIds,
  busy,
  toggleItem,
  setConfirmation,
}: {
  release: Series;
  open: boolean;
  first: boolean;
  showYear: boolean;
  toggle: (id: string) => void;
  wide: boolean;
  cellWidth: number;
  friend?: string;
  ownedIds: Set<string>;
  wishlistIds: Set<string>;
  busy: boolean;
  toggleItem: (field: ItemField, id: string) => void;
  setConfirmation: (value: Confirmation) => void;
}) {
  const releaseOwned = release.items.filter((i) => ownedIds.has(i.id)).length;
  const upcoming = release.status === "upcoming";
  const tags = [
    release.collaboration && "Collaboration",
    release.tags.includes("mixed-ip") && "Mixed IP",
    upcoming && "Coming soon",
  ].filter(Boolean);
  const visible = release.visibleItems;
  const renderGrid = useCallback(
    () => (
      <View
        style={{
          borderTopWidth: 1,
          borderColor: "#e6e6e6",
          paddingTop: 32,
          gap: 24,
        }}
      >
        <View style={[styles.spread, { flexWrap: "wrap", gap: 12 }]}>
          <Text style={[styles.label, { fontFamily: "BarlowMedium", color: "#8d8d8d" }]}>
            {visible.length} {visible.length === 1 ? "collectible" : "collectibles"} shown
          </Text>
          <View style={[styles.row, { gap: 16 }]}>
            {release.sourceUrl && (
              <TapScale
                accessibilityRole="link"
                onPress={() => Linking.openURL(release.sourceUrl!).catch(report)}
                style={{ borderBottomWidth: 1, borderColor: "#bdbdbd" }}
              >
                <Text style={releaseActionText}>
                  {release.sourceKind === "official-archive" ? "Official POP MART archive" : "Official POP MART"}
                </Text>
              </TapScale>
            )}
            {!friend && releaseOwned > 0 && !upcoming && (
              <TapScale
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setConfirmation({ name: release.name, ids: release.items.map((i) => i.id) })}
              >
                <Text style={releaseActionText}>Clear release</Text>
              </TapScale>
            )}
          </View>
        </View>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            columnGap: 12,
            rowGap: 32,
          }}
        >
          {visible.map((i) => {
            const owned = ownedIds.has(i.id),
              wished = wishlistIds.has(i.id);
            return (
              <View
                key={i.id}
                style={{
                  width: cellWidth,
                  alignSelf: "flex-start",
                }}
              >
                <CollectibleCard
                  name={i.name}
                  rarity={i.rarity}
                  odds={i.odds}
                  owned={owned}
                  wishlisted={wished}
                  artwork={
                    i.image.src ? (
                      <Image
                        accessibilityLabel={i.image.alt}
                        fadeDuration={0}
                        resizeMethod="resize"
                        source={{ uri: url(i.image.src) }}
                        style={{ flex: 1 }}
                      />
                    ) : (
                      <Text>Image unavailable</Text>
                    )
                  }
                  upcoming={release.status === "upcoming"}
                  savingOwned={busy}
                  savingWishlist={busy}
                  onOwnership={
                    friend ? undefined : () => toggleItem("owned", i.id)
                  }
                  onWishlist={
                    friend ? undefined : () => toggleItem("wishlist", i.id)
                  }
                />
              </View>
            );
          })}
        </View>
      </View>
    ),
    [
      release,
      visible,
      friend,
      releaseOwned,
      upcoming,
      busy,
      setConfirmation,
      cellWidth,
      ownedIds,
      wishlistIds,
      toggleItem,
    ],
  );
  return (
    <View style={{ paddingHorizontal: 20 }}>
      {showYear && (
        <Text
          style={{
            marginTop: first ? 32 : 64,
            paddingTop: 12,
            lineHeight: 20,
            marginBottom: 24,
            textAlign: "center",
            borderTopWidth: 1,
            fontFamily: "BarlowBold",
          }}
        >
          {release.year ?? "Date unknown"}
        </Text>
      )}
      <View
        style={{
          paddingVertical: 32,
          borderTopWidth: 1,
          borderColor: "#e6e6e6",
        }}
      >
        <TapScale
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => toggle(release.id)}
          style={{ gap: 16 }}
        >
          {tags.length > 0 && (
            <View style={[styles.row, { flexWrap: "wrap" }]}>
              {tags.map((tag) => (
                <Text
                  key={String(tag)}
                  style={[
                    styles.label,
                    {
                      backgroundColor:
                        tag === "Coming soon"
                          ? "#e60012"
                          : tag === "Mixed IP"
                            ? "#111"
                            : "#666",
                      color: "white",
                      fontSize: 9,
                      paddingVertical: 4,
                      paddingHorizontal: 8,
                    },
                  ]}
                >
                  {tag}
                </Text>
              ))}
            </View>
          )}
          <View style={[styles.row, { gap: 16 }]}>
            <View
              style={{
                width: 120,
                height: 120,
                backgroundColor: "#f6f6f6",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {release.coverImage ? (
                <Image
                  accessibilityLabel={release.name}
                  fadeDuration={0}
                  resizeMethod="resize"
                  source={{ uri: url(release.coverImage) }}
                  style={{ width: 120, height: 120 }}
                />
              ) : (
                <Text style={styles.small}>Image unavailable</Text>
              )}
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={[styles.label, { fontFamily: "BarlowMedium" }]}>
                {release.type}　·　
                {release.releaseDate
                  ? new Date(
                      release.releaseDate + "T12:00:00",
                    ).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : release.year || "Date unknown"}
              </Text>
              <Text style={styles.sub}>{release.name}</Text>
              {!friend && (
                <View style={{ marginTop: 8 }}>
                  <Progress
                    owned={releaseOwned}
                    total={release.items.length}
                    upcoming={upcoming}
                    complete
                  />
                </View>
              )}
              <View style={[styles.row, { alignSelf: "flex-end", marginTop: 4 }]}>
                <Text style={{ fontFamily: "BarlowBold", fontSize: 10 }}>
                  {open ? "Collapse" : "Expand"}
                </Text>
                <Icon name="chevron" rotate={open ? "180deg" : "0deg"} />
              </View>
            </View>
          </View>
        </TapScale>
        <SlidePanel
          open={open}
          gap={wide ? panelMotion.wideSeriesGap : panelMotion.seriesGap}
        >
          {renderGrid}
        </SlidePanel>
      </View>
    </View>
  );
});
