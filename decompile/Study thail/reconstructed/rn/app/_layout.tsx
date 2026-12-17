/**
 * app/_layout.tsx — 最小 expo-router 根布局
 *
 * 原 App 的根布局带 tab 组 `(tabs)`（home/course/dictionary/explore/profile）、主题 Provider、
 * 音频/录音 Provider、zustand persist 水合门（StudySessionScreenInner 里就有
 * `useUiStore.persist.hasHydrated()` 的等待，L2024062–L2024080）等。
 * 本重建只保留能让 /study 与 /study/session 跑起来的最小 Stack。
 */
import React from 'react';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="study/index" />
      <Stack.Screen name="study/session" />
    </Stack>
  );
}
