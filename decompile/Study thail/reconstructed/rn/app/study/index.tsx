/**
 * app/study/index.tsx — StudyLandingScreen（「学新词 / 复习」双卡片落地页）
 *
 * 路由：/study（原 App 路由表 `study/index` → StudyLandingScreen，mod 8853 / L2023625）
 *
 * 证据（UI_SPEC §2；R5 §4.2 / §5.2–§5.3、R2_learn §S0、R2_review §1–§2）：
 *   顶栏      `study-landing-header`，title `landing.title`='背单词'（i18n 701890 区，L2023164）
 *   复习块    `study-review-block`（L2023253）+ CTA `study-landing-review`（L2023283，`goSession('review')`）
 *   学新词块  `study-learn-block`（L2023306）+ 说明行 fromWordList/quotaNotice + CTA `study-landing-learn`
 *             （L2023378，`disabled = quotaReached`，`goSession('learn')`）
 *   当前词书行 `CurrentWordbookRow`（组件内）→ 切换后 `onSwitched` → `setTick(+1)` 重取
 *   浏览词书   `study-landing-browse`（accessibilityRole:'link'）→ `/word-lists/public`（L2023432）
 *
 * due count 两个来源（§2.3，勿混）：
 *   无 wordListId → `GET /api/study/due-count` 读 **`count`**（L2022908 / L2022924）
 *   有 wordListId → `fetchWordListDetail(id)` 读 **`dueReviewCount`**（L2023026）
 * caption 三态（L2023115–L2023140）：
 *   0 → `landing.review.none`='暂时没有到期的词'；undefined → `dashboard:today.valueUnavailable`='—'；
 *   否则 → `dashboard:today.review.dueCaption`='{count} 个词到期待复习'
 *
 * `useFocusEffect` 里拉 `daily-usage`（L949655）与 due（L2022856–L2022949），切词书后 setTick 重取。
 */
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { DailyWordUsage, StudyMode } from '../../src/study/types';
import {
  fetchDailyWordUsage,
  fetchDueCount,
  fetchWordListDetail,
  fetchWordLists,
} from '../../src/study/api';
import { t } from '../../src/study/strings';
import { colors, fontSize, radius, spacing, toneAccent } from '../../src/theme';
import { PrimaryButton } from '../../src/study/components/PrimaryButton';

interface WordListOption {
  id: string;
  name: string;
}

export default function StudyLandingScreen() {
  const router = useRouter();
  const [usage, setUsage] = useState<DailyWordUsage | null>(null);
  const [dueCount, setDueCount] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  /** 当前词书（原 App 来自 useCurrentWordListStore + GET /api/study/word-lists） */
  const [currentWordList, setCurrentWordList] = useState<WordListOption | null>({
    id: 'wl_mock',
    name: '模拟词书（mock）',
  });
  const [wordLists, setWordLists] = useState<WordListOption[]>([]);
  /** 切换词书 → setTick(+1) 触发重取（§2.5） */
  const [tick, setTick] = useState(0);
  const [, setSwitcherOpen] = useState(false);

  /** goSession(mode)（L2023082）：push `/study/session {mode, wordListId?}` */
  const goSession = useCallback(
    (mode: StudyMode) => {
      router.push({
        pathname: '/study/session',
        params: { mode, ...(currentWordList?.id ? { wordListId: currentWordList.id } : {}) },
      });
    },
    [currentWordList?.id, router],
  );

  const load = useCallback(async () => {
    void tick; // 切词书后 tick+1 → load 身份变化 → useFocusEffect 重新执行（§2.5）
    // ① 每日额度（失败只 warn：'Failed to load daily word usage'，L949681）
    try {
      const u = await fetchDailyWordUsage();
      setUsage(u);
    } catch (e) {
      console.warn('[study] Failed to load daily word usage', e);
    }
    // ② 到期数：有 wordListId → 词书详情 dueReviewCount（L2023026）
    //            无 wordListId → due-count 的 count（L2022924）
    try {
      if (currentWordList?.id) {
        const detail = await fetchWordListDetail(currentWordList.id);
        setDueCount(detail.dueReviewCount);
      } else {
        setDueCount(await fetchDueCount({}));
      }
    } catch (e) {
      console.warn('[study] Due count load failed', e); // L2022928 后
      setDueCount(undefined);
    }
    // ③ 词书列表（CurrentWordbookRow / WordbookSwitcher）
    try {
      const res = await fetchWordLists();
      setWordLists(res.wordLists);
      if (res.currentId) {
        const found = res.wordLists.find((w) => w.id === res.currentId);
        if (found) setCurrentWordList((prev) => (prev?.id === found.id ? prev : found));
      }
    } catch (e) {
      console.warn('[study] Word lists load failed', e);
    } finally {
      setLoading(false);
    }
  }, [currentWordList?.id, tick]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        await load();
        if (cancelled) return;
      })();
      return () => {
        cancelled = true;
      };
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  /** 切换词书后：onSwitched → setTick(+1)（L2023432 区 CurrentWordbookRow.onSwitched） */
  const handleSwitched = useCallback((next: WordListOption) => {
    setCurrentWordList(next);
    setSwitcherOpen(false);
    setTick((x) => x + 1);
  }, []);

  /* —— 复习卡 caption 三态（L2023115–L2023140） —— */
  const reviewCaption =
    dueCount === undefined
      ? t('dashboard:today.valueUnavailable')
      : dueCount === 0
        ? t('study:landing.review.none')
        : t('dashboard:today.review.dueCaption', { count: dueCount });

  const learnedToday = usage?.learnedToday;
  const quotaReached =
    !!usage && (usage.canStudy === false || (usage.limit > 0 && usage.used >= usage.limit));

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* —— 顶栏 SubpageTopBar（study-landing-header，L2023164） —— */}
        <View style={styles.header} testID="study-landing-header">
          <Text style={styles.headerTitle}>{t('study:landing.title')}</Text>

          {/* —— CurrentWordbookRow（当前词书行 + 切换） —— */}
          <Pressable
            testID="study-landing-current-wordbook"
            style={styles.wordbookBtn}
            onPress={() => {
              // 原 App：WordbookSwitcher（列表来自 GET /api/study/word-lists）
              const idx = wordLists.findIndex((w) => w.id === currentWordList?.id);
              const next = wordLists[(idx + 1) % Math.max(1, wordLists.length)];
              if (next) handleSwitched(next);
              else console.warn('[study] wordbook switcher: 列表为空');
            }}
          >
            <Text style={styles.wordbookLabel}>{currentWordList?.name ?? '未选择词书'}</Text>
            <Text style={styles.wordbookChevron}>{'▾'}</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingBox} testID="study-landing-loading">
            <ActivityIndicator />
            <Text style={styles.loadingText}>{'加载中…'}</Text>
          </View>
        ) : (
          <>
            {/* ——— 复习块（study-review-block，L2023253） ——— */}
            <View style={[styles.card, { borderColor: toneAccent('review') }]} testID="study-review-block">
              <View style={styles.cardHead}>
                <Text style={styles.cardIcon}>{'🔁'}</Text>
                <Text style={styles.cardTitle}>{t('study:landing.review.title')}</Text>
              </View>

              <Text style={styles.dueValue} testID="study-review-due-count">
                {dueCount === undefined ? '—' : String(dueCount)}
              </Text>
              <Text style={styles.cardCaption}>{reviewCaption}</Text>

              <PrimaryButton
                testID="study-landing-review"
                label={t('study:landing.review.cta')}
                onPress={() => goSession('review')}
                tone="secondary"
              />
            </View>

            {/* ——— 学新词块（study-learn-block，L2023306） ——— */}
            <View style={[styles.card, { borderColor: toneAccent('learn') }]} testID="study-learn-block">
              <View style={styles.cardHead}>
                <Text style={styles.cardIcon}>{'📘'}</Text>
                <Text style={styles.cardTitle}>{t('study:landing.learn.title')}</Text>
              </View>

              <Text style={styles.dueValue} testID="study-learn-today-value">
                {learnedToday === undefined ? '—' : String(learnedToday)}
              </Text>
              {/* caption = dashboard:progress.newWordsLabel（'今日新词'） */}
              <Text style={styles.cardCaption}>{t('dashboard:progress.newWordsLabel')}</Text>

              {/* 附加行 1：fromWordList（有当前词书时） */}
              {currentWordList ? (
                <Text style={styles.cardNote} testID="study-learn-from-word-list">
                  {t('study:landing.learn.fromWordList', { name: currentWordList.name })}
                </Text>
              ) : null}

              {/* 附加行 2：quotaNotice（额度耗尽时，landing.learn.quotaReached） */}
              {quotaReached ? (
                <Text style={styles.cardWarn} testID="study-learn-quota-notice">
                  {t('study:landing.learn.quotaReached')}
                </Text>
              ) : null}

              {/* LearnQuotaLines：testID=dashboard-stat-new-words（L1405325–L1405382） */}
              <Text testID="dashboard-stat-new-words" style={styles.quota}>
                {t('study:dailyUsage.compact', {
                  used: usage?.used ?? 0,
                  limit: usage?.limit ?? 30,
                })}
              </Text>

              {/* CTA：tone primary / shape pill / fit / disabled = quotaReached（L2023378） */}
              <PrimaryButton
                testID="study-landing-learn"
                label={t('study:landing.learn.cta')}
                onPress={() => goSession('learn')}
                disabled={quotaReached}
              />
            </View>

            {/* ——— 浏览词书（study-landing-browse，accessibilityRole:'link'，L2023432） ——— */}
            <Pressable
              testID="study-landing-browse"
              accessibilityRole="link"
              onPress={() => router.push('/word-lists/public')}
              hitSlop={8}
              style={styles.browse}
            >
              <Text style={styles.browseLabel}>{t('study:landing.browseWordLists')}</Text>
            </Pressable>
          </>
        )}

        {/* 调试用：切词书重新拉取的计数（tick 变化 → load 依赖阻塞在这里，实际由 handleSwitched 触发） */}
        <Text style={styles.tick} testID="study-landing-tick">{`#${tick}`}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.lg },
  header: { gap: spacing.sm, paddingTop: spacing.sm },
  headerTitle: { fontSize: fontSize.title + 6, fontWeight: '700', color: colors.text },
  wordbookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  wordbookLabel: { fontSize: fontSize.body, color: colors.text },
  wordbookChevron: { fontSize: fontSize.body, color: colors.textSubtle },
  loadingBox: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  loadingText: { color: colors.textSubtle },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardIcon: { fontSize: 22 },
  cardTitle: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  cardCaption: { fontSize: fontSize.body, color: colors.textSubtle },
  cardNote: { fontSize: fontSize.caption, color: colors.textSubtle },
  cardWarn: { fontSize: fontSize.caption, color: '#B54708' },
  quota: { fontSize: fontSize.bodyLg, fontWeight: '600', color: colors.text },
  dueValue: { fontSize: fontSize.hero, fontWeight: '700', color: colors.text },
  browse: { alignItems: 'center', paddingVertical: spacing.md },
  browseLabel: { color: colors.primary, fontSize: fontSize.body, textDecorationLine: 'underline' },
  tick: { textAlign: 'center', color: colors.muted, fontSize: fontSize.caption },
});
