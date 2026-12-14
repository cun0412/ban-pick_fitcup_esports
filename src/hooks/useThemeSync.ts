import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useBroadcast } from './useBroadcast';
import {
  DEFAULT_THEME_CONFIG,
  extractThemePayload,
  useThemeStore,
  type ThemeBackgroundConfig,
  type ThemeConfig,
} from '../stores/themeStore';

/**
 * Hook đồng bộ giao diện giải (Theme) & nền (Background) theo thời gian thực cho mọi Overlay.
 * Hỗ trợ tham số URL ghi đè tạm thời:
 *   ?bg=transparent|chroma|dark|theme
 *   ?bgimg=<url>
 *   ?accent=<hex không có #>
 */
export function useThemeSync(overlayId?: string) {
  const [searchParams] = useSearchParams();
  const { subscribe, send } = useBroadcast('theme-channel', { remoteListen: true });
  const [theme, setTheme] = useState<ThemeConfig>(() =>
    extractThemePayload(useThemeStore.getState())
  );

  useEffect(() => {
    let receivedLive = false;
    useThemeStore
      .getState()
      .hydrate()
      .then(() => {
        if (!receivedLive) {
          setTheme(extractThemePayload(useThemeStore.getState()));
        }
      });

    const unsub = subscribe((msg) => {
      if (msg.type === 'theme-sync' && msg.payload) {
        receivedLive = true;
        setTheme(msg.payload as ThemeConfig);
      }
    });
    send('request-sync', {});
    return unsub;
  }, [subscribe, send]);

  const bgParam = searchParams.get('bg') as
    | 'transparent'
    | 'chroma'
    | 'dark'
    | 'theme'
    | null;
  const bgImgParam = searchParams.get('bgimg');
  const accentParam = searchParams.get('accent');

  const resolvedTheme = useMemo<ThemeConfig>(() => {
    if (!accentParam) return theme;
    const cleanHex = accentParam.replace(/[^0-9a-fA-F]/g, '').slice(0, 8);
    if (!cleanHex) return theme;
    return { ...theme, primaryColor: `#${cleanHex}` };
  }, [theme, accentParam]);

  const resolvedBackground = useMemo<ThemeBackgroundConfig>(() => {
    const perOverlay = overlayId ? resolvedTheme.perOverlayBg?.[overlayId] : undefined;
    const merged: ThemeBackgroundConfig = {
      ...resolvedTheme.background,
      ...(perOverlay || {}),
    };
    if (bgImgParam) {
      merged.bgType = 'image';
      merged.bgImageUrl = bgImgParam;
    }
    if (bgParam === 'transparent') merged.bgType = 'transparent';
    else if (bgParam === 'chroma') merged.bgType = 'chroma';
    else if (bgParam === 'dark') merged.bgType = 'solid';
    return merged;
  }, [resolvedTheme, overlayId, bgParam, bgImgParam]);

  // Cập nhật CSS variables & tiêu đề tab theo tên giải
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--fc-primary', resolvedTheme.primaryColor || DEFAULT_THEME_CONFIG.primaryColor);
    root.style.setProperty('--fc-secondary', resolvedTheme.secondaryColor || DEFAULT_THEME_CONFIG.secondaryColor);
    root.style.setProperty('--fc-team-a', resolvedTheme.teamAColor || DEFAULT_THEME_CONFIG.teamAColor);
    root.style.setProperty('--fc-team-b', resolvedTheme.teamBColor || DEFAULT_THEME_CONFIG.teamBColor);
    if (resolvedTheme.tournamentName) {
      document.title = `${resolvedTheme.tournamentName} · Broadcast`;
    }
  }, [resolvedTheme]);

  return {
    theme: resolvedTheme,
    background: resolvedBackground,
    bgParam,
  };
}
