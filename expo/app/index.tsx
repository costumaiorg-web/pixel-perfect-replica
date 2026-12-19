import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import ReanimatedDrawerLayout, { type DrawerLayoutMethods } from "react-native-gesture-handler/ReanimatedDrawerLayout";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CINEMA_HOLD_MS, CinemaOverlay, useCinema } from "@/components/Cinema";
import { DrawerContent } from "@/components/DrawerContent";
import { Explosion } from "@/components/Explosion";
import { Icon } from "@/components/Icon";
import { MemeRow } from "@/components/MemeRow";
import { Button } from "@/components/ui/Button";
import { DisplayText } from "@/components/ui/DisplayText";
import { Text } from "@/components/ui/Text";
import { searchMemes } from "@/lib/api.gen";
import { impact, success, tick } from "@/lib/haptics";
import { isBackendAvailable } from "@/lib/lovable-api";
import { type Filter, FILTERS, type MemeAsset, SHUFFLE_TERMS } from "@/lib/memes";
import { useReduceMotion } from "@/lib/motion";
import {
  addHistory,
  setCurrentAsset,
  takePendingSearch,
  toggleFavorite,
  updateSettings,
  usePendingSearch,
  useStore,
} from "@/lib/store";
import { displayFont, space, useThemeColors } from "@/lib/theme";

type Status = "loading" | "ready" | "error";
type Lane = { key: string; title: string; items: MemeAsset[]; height: number };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const drawer = useRef<DrawerLayoutMethods>(null);
  const reduceMotion = useReduceMotion();

  const ready = useStore((state) => state.ready);
  const onboarded = useStore((state) => state.settings.onboarded);
  const fastMode = useStore((state) => state.settings.fastMode);
  const favorites = useStore((state) => state.favorites);
  const favoriteIds = useMemo(() => new Set(favorites.map((item) => item.id)), [favorites]);

  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [status, setStatus] = useState<Status>("loading");
  const [items, setItems] = useState<MemeAsset[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [run, setRun] = useState({ id: 0, stagger: false });
  const [slam, setSlam] = useState("");
  const latest = useRef(0);
  const { play, finish, shakeStyle, values } = useCinema();
  const still = fastMode || reduceMotion;

  const search = useCallback(
    async (q: string, f: Filter, dramatic: boolean) => {
      const id = ++latest.current;
      const cinema = dramatic && !still;
      setQuery(q);
      setStatus("loading");
      const started = Date.now();
      if (cinema) {
        setSlam(q || "Trending");
        play();
        impact();
      }
      try {
        const result = await searchMemes(q ? { q, filter: f } : { filter: f });
        if (cinema) await wait(Math.max(0, CINEMA_HOLD_MS - (Date.now() - started)));
        if (id !== latest.current) return;
        setItems(result.items);
        setNextCursor(result.nextCursor);
        setStatus("ready");
        setRun((previous) => ({ id: previous.id + 1, stagger: dramatic && !still }));
      } catch {
        if (id === latest.current) setStatus("error");
      } finally {
        if (cinema && id === latest.current) finish();
      }
    },
    [still, play, finish],
  );

  // The first view is today's trending pictures, before anything is typed.
  useEffect(() => {
    void search("", "all", false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = useCallback(
    (raw: string) => {
      const q = raw.trim();
      Keyboard.dismiss();
      setText(q);
      if (q) addHistory(q);
      void search(q, filter, true);
    },
    [filter, search],
  );

  // A search asked for from the drawer's history or another screen.
  const pending = usePendingSearch();
  useEffect(() => {
    if (pending === null) return;
    const q = takePendingSearch();
    if (q !== null) submit(q);
  }, [pending, submit]);

  const chooseFilter = (next: Filter) => {
    if (next === filter) return;
    tick();
    setFilter(next);
    void search(query, next, false);
  };

  const shuffle = () => {
    const others = SHUFFLE_TERMS.filter((term) => term !== query);
    const term = others[Math.floor(Math.random() * others.length)] ?? "cat";
    success();
    submit(term);
  };

  const loadMore = async () => {
    if (nextCursor === null || loadingMore) return;
    setLoadingMore(true);
    try {
      const more = await searchMemes(query ? { q: query, filter, cursor: nextCursor } : { filter, cursor: nextCursor });
      setItems((current) => {
        const known = new Set(current.map((item) => item.id));
        return [...current, ...more.items.filter((item) => !known.has(item.id))];
      });
      setNextCursor(more.nextCursor);
    } catch {
      setNextCursor(null);
    } finally {
      setLoadingMore(false);
    }
  };

  const open = useCallback(
    (asset: MemeAsset) => {
      setCurrentAsset(asset);
      router.push("/preview");
    },
    [router],
  );

  const favorite = useCallback((asset: MemeAsset) => {
    tick();
    toggleFavorite(asset);
  }, []);

  const lanes = useMemo<Lane[]>(() => {
    const top = items.slice(0, 10);
    const rest = items.slice(10);
    const isTemplate = (item: MemeAsset) => item.id.startsWith("imgflip:");
    const all: Lane[] = [
      { key: "top", title: query ? "Top hits" : "Trending now", items: top, height: 230 },
      { key: "templates", title: "Meme templates", items: rest.filter(isTemplate), height: 150 },
      {
        key: "pictures",
        title: "Reaction pictures",
        items: rest.filter((item) => !isTemplate(item) && item.type !== "cutout" && item.type !== "gif"),
        height: 170,
      },
      { key: "cutouts", title: "Cutouts", items: rest.filter((item) => item.type === "cutout"), height: 150 },
      { key: "gifs", title: "GIFs", items: rest.filter((item) => item.type === "gif"), height: 150 },
    ];
    return all.filter((lane) => lane.items.length > 0);
  }, [items, query]);

  const empty =
    status === "loading" ? (
      <View style={{ gap: space.group }}>
        {[230, 150].map((height) => (
          <View key={height} style={{ gap: space.item, paddingHorizontal: space.margin }}>
            <View className="h-[22px] w-[140px] rounded-control bg-muted" />
            <View className="flex-row gap-item">
              <View className="rounded-card bg-muted" style={{ height, width: height * 0.9 }} />
              <View className="rounded-card bg-muted" style={{ height, width: height * 0.9 }} />
            </View>
          </View>
        ))}
      </View>
    ) : status === "error" ? (
      <View className="items-center gap-item px-margin pt-pause">
        <Text className="text-center text-[17px]">
          {isBackendAvailable() ? "The search didn't load." : "Search isn't connected in this view yet."}
        </Text>
        <Button variant="tinted" onPress={() => void search(query, filter, false)}>
          Try again
        </Button>
      </View>
    ) : (
      <View className="items-center gap-item px-margin pt-pause">
        <Text className="text-center text-[17px]">
          {query ? `Nothing for "${query}" in this filter.` : "Nothing in this filter right now."}
        </Text>
        <Button variant="tinted" onPress={shuffle}>
          Shuffle burst
        </Button>
      </View>
    );

  return (
    <View className="flex-1 bg-background">
      <ReanimatedDrawerLayout
        ref={drawer}
        drawerWidth={Math.min(340, width * 0.86)}
        renderNavigationView={() => (
          <DrawerContent
            onClose={() => drawer.current?.closeDrawer()}
            onSearch={(q) => {
              setText(q);
              submit(q);
            }}
          />
        )}
      >
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
          <Animated.View style={[{ flex: 1 }, shakeStyle]}>
            <View style={{ paddingTop: insets.top + space.stack, gap: space.item }}>
              <View className="flex-row items-center gap-stack px-stack">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open menu"
                  onPress={() => drawer.current?.openDrawer()}
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:bg-secondary"
                >
                  <Icon sf="line.3.horizontal" android="menu" size={24} color={colors.foreground} />
                </Pressable>
                <View className="flex-1">
                  <DisplayText size={34} weight="400" family={displayFont} fit style={{ color: colors.foreground }}>
                    {(query || "Trending").toUpperCase()}
                  </DisplayText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Shuffle burst: search something random"
                  onPress={shuffle}
                  className="mr-item min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:opacity-70"
                >
                  <Icon sf="shuffle" android="shuffle" size={20} color={colors.accent} />
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}
              >
                {FILTERS.map((option) => {
                  const selected = option.value === filter;
                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => chooseFilter(option.value)}
                      className={
                        selected
                          ? "min-h-[44px] justify-center rounded-full bg-primary px-4 active:opacity-80"
                          : "min-h-[44px] justify-center rounded-full bg-secondary px-4 active:opacity-70"
                      }
                    >
                      <Text className={selected ? "text-[15px] font-semibold text-primary-foreground" : "text-[15px] text-secondary-foreground"}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <FlatList
              key={run.id}
              style={{ flex: 1 }}
              data={status === "ready" ? lanes : []}
              keyExtractor={(lane) => lane.key}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={{ paddingTop: space.margin, paddingBottom: space.group, gap: space.group }}
              ListEmptyComponent={empty}
              ListFooterComponent={
                status === "ready" && nextCursor !== null && lanes.length > 0 ? (
                  <View className="px-margin">
                    <Button variant="tinted" disabled={loadingMore} onPress={() => void loadMore()}>
                      {loadingMore ? "Loading more" : "More results"}
                    </Button>
                  </View>
                ) : undefined
              }
              renderItem={({ item, index }) => (
                <MemeRow
                  title={item.title}
                  items={item.items}
                  height={item.height}
                  favoriteIds={favoriteIds}
                  index={index}
                  stagger={run.stagger}
                  onOpen={open}
                  onToggleFavorite={favorite}
                />
              )}
            />

            <View
              className="flex-row items-center gap-stack bg-background px-margin pt-stack"
              style={{ paddingBottom: Math.max(insets.bottom, space.item) }}
            >
              <View className="min-h-[52px] flex-1 flex-row items-center gap-stack rounded-full bg-input px-inset">
                <Icon sf="magnifyingglass" android="search" size={20} color={colors.mutedForeground} />
                <TextInput
                  value={text}
                  onChangeText={setText}
                  onSubmitEditing={() => submit(text)}
                  placeholder="Search memes, reactions, stickers"
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="search"
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel="Search memes"
                  className="min-h-[52px] flex-1 text-[17px] text-foreground"
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search"
                onPress={() => submit(text)}
                className="h-[52px] w-[52px] items-center justify-center rounded-full bg-primary active:opacity-80"
              >
                <Icon sf="arrow.right" android="arrow_forward" size={22} color={colors.primaryForeground} />
              </Pressable>
            </View>
          </Animated.View>
          <CinemaOverlay values={values} query={slam} />
        </KeyboardAvoidingView>
      </ReanimatedDrawerLayout>

      {ready && !onboarded ? (
        <Explosion
          images={items.slice(0, 20).map((item) => item.thumbUrl)}
          still={still}
          onContinue={() => {
            success();
            updateSettings({ onboarded: true });
          }}
        />
      ) : null}
    </View>
  );
}
