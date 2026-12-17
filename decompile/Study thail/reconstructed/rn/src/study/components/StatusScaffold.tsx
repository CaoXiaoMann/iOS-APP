/**
 * StatusScaffold.tsx — 空态 / 阻断态 / 失败态 / 手动开始卡共用的状态脚手架
 *
 * 证据（UI_SPEC §2.4 / §3.1 / §3.6.1；原 App 组件名 `StatusScaffold`）：
 *   - 学习空态：`study-learn-empty` → `StatusScaffold`（testID `study-learn-empty-state`，
 *     title `learn.empty.title`='暂时没有新词可学'，description 由 `learnEmptyReason` 映射，
 *     `primaryAction` 按 reason 分支）—— L2029401 / L2029423 / L2029437 / L2029447–2029559
 *   - 阻断态：`study-learn-blocked` → `StatusScaffold role:'alert'` icon `lock` —— L2031059–L2031060
 *   - 加载失败：`study-learn-load-failed` → `StatusScaffold role:'alert'` icon `cloud_off`，
 *     title `errors.loadFailed`，主按钮 icon `replay` label `common:retry`（`page-error-retry`）—— L2030998–L2031033
 *   - 手动开始卡：`study-entry`（icon `school`，title = 会话标题，description = 汇总文案 +\n+
 *     `loading.autoPlayHint`）+ `PrimaryButton{icon:'play_arrow'}`（`study-start-button`）—— L2029248–L2029269
 *   - 结算页主体也用 StatusScaffold（`mark:'mai'`，`course-complete`）—— L2032034/L2032107
 *   - 专项空态：`study-review-empty-question-type` / `-state`（icon `track_changes`）—— L2029567/L2029589
 *   - 通用空态：`session-empty` / `session-empty-state`（L2029771）+ `session-empty-back`（L2029817）
 *
 * 原组件的 `role` / `mark` / `icon` 都是图标字体名（MaterialIcons 语义），本重建用 emoji 占位
 * （原图标字体未随包提供，见 README「未实现」）。
 */
import React, { type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../theme';

export type StatusScaffoldRole = 'info' | 'alert';

export interface StatusScaffoldProps {
  /** 原 App 的 icon 名（MaterialIcons 语义）：school / lock / cloud_off / calendar_today / book / track_changes */
  icon?: string;
  /** 原 App 的 role：alert 时用警示配色 */
  role?: StatusScaffoldRole;
  title: string;
  description?: string;
  /** 原 App 的 mark（结算页用 'mai'）—— 本重建忽略 */
  mark?: string;
  /** 容器 testID，如 `study-learn-empty-state` */
  testID?: string;
  children?: ReactNode;
}

/** 图标名 → emoji（占位；原 App 用图标字体） */
const ICON_EMOJI: Record<string, string> = {
  school: '📘',
  lock: '🔒',
  cloud_off: '☁️',
  calendar_today: '📅',
  book: '📗',
  track_changes: '🎯',
  play_circle: '▶️',
  mai: '⭐',
};

export function StatusScaffold({ icon, role = 'info', title, description, testID, children }: StatusScaffoldProps) {
  return (
    <ScrollView contentContainerStyle={styles.wrap} testID={testID}>
      <View style={styles.inner}>
        {icon ? <Text style={styles.icon}>{ICON_EMOJI[icon] ?? '•'}</Text> : null}
        <Text style={[styles.title, role === 'alert' && styles.titleAlert]}>{title}</Text>
        {description ? <Text style={styles.desc}>{description}</Text> : null}
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, padding: spacing.xl, justifyContent: 'center' },
  inner: { alignItems: 'center', gap: spacing.sm },
  icon: { fontSize: 48 },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text, textAlign: 'center' },
  titleAlert: { color: colors.danger },
  desc: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center' },
  actions: { gap: spacing.sm, marginTop: spacing.xl, alignSelf: 'stretch' },
});

export default StatusScaffold;
