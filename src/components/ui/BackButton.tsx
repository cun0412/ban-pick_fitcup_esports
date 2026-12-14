import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/**
 * Quay lại trang trước trong lịch sử SPA nếu có, nếu không (mở tab mới trực tiếp)
 * thì điều hướng về fallbackTo.
 */
export function useGoBack(fallbackTo = '/quan-tri') {
  const navigate = useNavigate();
  return () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' ? idx > 0 : window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };
}

export interface BackButtonProps {
  fallbackTo?: string;
  label?: string;
  title?: string;
  className?: string;
}

export function BackButton({
  fallbackTo = '/quan-tri',
  label = 'Quay lại',
  title = 'Quay về trang trước',
  className = 'px-3 py-1.5 bg-[#212E3B] hover:bg-[#2A3948] border border-[#343434] text-xs font-bold uppercase tracking-[0.06em] text-[#F9F9F9] whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer',
}: BackButtonProps) {
  const goBack = useGoBack(fallbackTo);
  return (
    <button type="button" onClick={goBack} title={title} className={className}>
      <ArrowLeft className="w-3.5 h-3.5" />
      {label}
    </button>
  );
}
