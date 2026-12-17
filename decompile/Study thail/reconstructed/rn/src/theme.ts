/**
 * theme.ts — 学习会话的视觉常量
 *
 * ⚠ 说明：原 App 的配色来自主题系统（`SessionToneProvider` + `studySessionTone(kind)`，
 * decompiled.js:2032286–2032310；另有多套 levelTheme / 深色主题），**具体色值未在反编译证据里
 * 被整理出来**，因此下面的色值都是「重建用的占位值」，不是原 App 像素级还原。
 * 每处都标了它在原 App 里对应的语义角色。
 */

import { StudySessionTone } from './study/types';

export const colors = {
  bg: '#FFFFFF', // 会话背景（原值未确认）
  surface: '#F7F8FA', // 卡片/次级面（原值未确认）
  border: '#E4E7EC', // 描边（原值未确认）
  text: '#101828', // 主文字（原值未确认）
  textSubtle: '#667085', // 次级文字（原值未确认）
  /** 正确/通过（原 App 的 success tone，色值未确认） */
  success: '#12B76A',
  /** 错误（原 App 的 error tone，色值未确认） */
  danger: '#F04438',
  /** 主按钮（原 App 的 primary/brand 色，色值未确认） */
  primary: '#2E90FA',
  primaryText: '#FFFFFF',
  /** 禁用态 */
  muted: '#D0D5DD',
};

/**
 * studySessionTone(kind)（2032286–2032310）：
 *   learn → 'learn' / review → 'review' / focus → 'neutral' / daily → 'review'（同 R2_review §1）
 * 原 App 用它切主题色；这里只映射到一组强调色。
 */
export function toneAccent(tone: StudySessionTone): string {
  switch (tone) {
    case 'learn':
      return '#2E90FA';
    case 'review':
      return '#7A5AF8';
    default:
      return '#475467';
  }
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const fontSize = {
  caption: 12,
  body: 15,
  bodyLg: 17,
  title: 20,
  hero: 34, // 学卡的泰文主行
};
