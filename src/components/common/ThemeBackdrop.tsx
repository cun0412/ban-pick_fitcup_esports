import { GRADIENT_PRESETS, type ThemeBackgroundConfig } from '../../stores/themeStore';

interface ThemeBackdropProps {
  background: ThemeBackgroundConfig;
}

/**
 * Lớp nền động cho các Overlay toàn màn hình:
 * hỗ trợ Trong suốt, Chroma xanh lá, Màu đặc, Gradient (6+ mẫu), Ảnh tùy chọn, Video lặp (mp4/webm)
 * kèm dim, blur, vignette và lớp hoa văn mịn.
 */
export default function ThemeBackdrop({ background }: ThemeBackdropProps) {
  if (background.bgType === 'transparent') return null;

  if (background.bgType === 'chroma') {
    return <div className="pointer-events-none absolute inset-0 bg-[#00ff00]" />;
  }

  const preset =
    GRADIENT_PRESETS.find((g) => g.id === background.gradientId) || GRADIENT_PRESETS[0];

  const filterStyle =
    background.blur > 0 ? { filter: `blur(${background.blur}px)`, transform: 'scale(1.04)' } : undefined;

  const wmOpacity = Math.min(1, Math.max(0, (background.watermarkOpacity ?? 22) / 100));
  const wmBlur = Math.max(0, background.watermarkBlur ?? 8);
  const wmUrl = background.watermarkUrl ?? (background.bgType === 'gradient' ? background.bgImageUrl : '');

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#08060A]">
      {background.bgType === 'solid' && (
        <div
          className="absolute inset-0"
          style={{ backgroundColor: background.solidColor || '#090d14' }}
        />
      )}

      {background.bgType === 'gradient' && (
        <div className="absolute inset-0" style={{ background: preset.css }} />
      )}

      {/* Ảnh mờ (watermark) phủ nhẹ lên nền màu/gradient */}
      {(background.bgType === 'gradient' || background.bgType === 'solid') && wmUrl && wmOpacity > 0 && (
        <img
          src={wmUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover mix-blend-luminosity"
          style={{
            opacity: wmOpacity,
            filter: wmBlur > 0 ? `blur(${wmBlur}px)` : undefined,
            transform: 'scale(1.06)',
          }}
        />
      )}

      {background.bgType === 'image' && background.bgImageUrl && (
        <img
          src={background.bgImageUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          style={filterStyle}
        />
      )}

      {background.bgType === 'video' && background.bgVideoUrl && (
        <video
          src={background.bgVideoUrl}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
          style={filterStyle}
        />
      )}

      {/* Dim (làm tối nền để chữ overlay nổi bật) */}
      {background.dim > 0 && (
        <div
          className="absolute inset-0 bg-black"
          style={{ opacity: Math.min(0.92, Math.max(0, background.dim / 100)) }}
        />
      )}

      {/* Vignette */}
      {background.vignette > 0 && (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 50%, transparent 45%, rgba(0,0,0,${(
              background.vignette / 100
            ).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Lớp hoa văn / vạch tactical mịn */}
      {background.patternOpacity > 0 && (
        <div
          className="absolute inset-0 fc-tactical-hatch"
          style={{ opacity: Math.min(1, Math.max(0, background.patternOpacity / 100)) }}
        />
      )}
    </div>
  );
}
