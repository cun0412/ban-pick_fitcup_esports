import React from 'react';
import OverlayWrapper from './OverlayWrapper';
import ThemeBackdrop from './ThemeBackdrop';
import { useThemeSync } from '../../hooks/useThemeSync';
import type { ThemeConfig } from '../../stores/themeStore';

interface BroadcastShellProps {
  overlayId: string;
  /** Nếu true: bỏ lớp nền ThemeBackdrop khi không có ?bg=theme/dark (dành cho HUD đè lên game như scorebug, lowerthird, ticker, cast) */
  transparentByDefault?: boolean;
  children: (ctx: { theme: ThemeConfig }) => React.ReactNode;
}

/**
 * Khung chuẩn 1920x1080 cho các Overlay phát sóng:
 * - Tự động đồng bộ Theme & CSS variables
 * - Tuân thủ vùng an toàn 5% mép màn hình khi hiển thị toàn màn hình
 * - Nền trong suốt tuyệt đối khi transparent
 */
export default function BroadcastShell({
  overlayId,
  transparentByDefault = false,
  children,
}: BroadcastShellProps) {
  const { theme, background, bgParam } = useThemeSync(overlayId);

  const effectiveBgType =
    transparentByDefault && (!bgParam || bgParam === 'theme')
      ? 'transparent'
      : background.bgType;

  const wrapperOverride =
    effectiveBgType === 'transparent'
      ? 'transparent'
      : effectiveBgType === 'chroma'
      ? 'chroma'
      : 'dark';

  return (
    <OverlayWrapper bgOverride={wrapperOverride}>
      <div className="relative w-full h-full text-white overflow-hidden font-body">
        <ThemeBackdrop
          background={{ ...background, bgType: effectiveBgType }}
        />
        <div className="relative z-10 w-full h-full">
          {children({ theme })}
        </div>
      </div>
    </OverlayWrapper>
  );
}
