import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSettingsStore } from '../../stores/settingsStore';

interface OverlayWrapperProps {
  children: React.ReactNode;
  bgOverride?: 'transparent' | 'chroma' | 'dark';
  className?: string;
}

/**
 * Wrapper cho các trang Overlay (1920x1080)
 * Tự động scale và căn giữa chuẩn 16:9 theo kích thước cửa sổ OBS/trình duyệt, không bị lệch trái
 */
export default function OverlayWrapper({
  children,
  bgOverride,
  className = '',
}: OverlayWrapperProps) {
  const [searchParams] = useSearchParams();
  const storeBg = useSettingsStore((s) => s.overlayBg);
  const [viewport, setViewport] = useState(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1920, h: 1080 }
  );

  const bgParam = searchParams.get('bg') as 'transparent' | 'chroma' | 'dark' | null;
  const bgMode = bgParam || bgOverride || storeBg || 'dark';

  useEffect(() => {
    const updateScale = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const scale = Math.min(viewport.w / 1920, viewport.h / 1080) || 1;
  const logicalW = Math.max(1920, Math.ceil(viewport.w / scale));
  const logicalH = Math.max(1080, Math.ceil(viewport.h / scale));

  // Cập nhật màu nền html, body, #root và ẩn thanh cuộn / con trỏ chuột trên OBS Overlay
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const rootEl = document.getElementById('root');
    const prevBodyClass = body.className;

    const bgValue =
      bgMode === 'transparent'
        ? 'transparent'
        : bgMode === 'chroma'
        ? '#00ff00'
        : 'var(--color-background, #08060A)';

    html.style.setProperty('background', bgValue, 'important');
    html.style.setProperty('overflow', 'hidden', 'important');
    html.style.setProperty('cursor', 'none', 'important');

    body.style.setProperty('background', bgValue, 'important');
    body.style.setProperty('overflow', 'hidden', 'important');
    body.style.setProperty('cursor', 'none', 'important');

    if (rootEl) {
      rootEl.style.setProperty('background', bgValue, 'important');
      rootEl.style.setProperty('overflow', 'hidden', 'important');
    }

    return () => {
      body.className = prevBodyClass;
      html.style.removeProperty('background');
      html.style.removeProperty('overflow');
      html.style.removeProperty('cursor');
      body.style.removeProperty('background');
      body.style.removeProperty('overflow');
      body.style.removeProperty('cursor');
      if (rootEl) {
        rootEl.style.removeProperty('background');
        rootEl.style.removeProperty('overflow');
      }
    };
  }, [bgMode]);

  const bgClass =
    bgMode === 'transparent'
      ? 'overlay-transparent'
      : bgMode === 'chroma'
      ? 'overlay-chroma'
      : 'overlay-dark';

  return (
    <div
      className={`w-screen h-screen overflow-hidden ${bgClass}`}
    >
      <div
        className={`overlay-container relative overflow-hidden ${className}`}
        style={{
          width: `${logicalW}px`,
          height: `${logicalH}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  );
}
