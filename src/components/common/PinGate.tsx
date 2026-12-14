import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { fetchAuthStatus, onAuthRequired } from '../../lib/api';

interface PinGateProps {
  children: React.ReactNode;
}

/**
 * Bảo vệ các trang Control/Admin bằng tài khoản quản trị (ADMIN_USERNAME / ADMIN_PASSWORD phía server).
 * Phiên làm việc được lưu bằng cookie httpOnly do backend cấp, không dùng localStorage.
 * Nếu chưa đăng nhập, chuyển hướng về trang đăng nhập /admin.
 */
export default function PinGate({ children }: PinGateProps) {
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAuthStatus().then((st) => {
      if (!active) return;
      setUnlocked(!st.pinRequired || st.authenticated);
      setChecking(false);
    });
    const unsub = onAuthRequired(() => {
      setUnlocked(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [location.pathname]);

  if (checking) {
    return (
      <div className="hub-modern min-h-screen bg-[#1A242E] text-[#A3ABB3] flex items-center justify-center text-sm">
        Đang kiểm tra quyền điều khiển...
      </div>
    );
  }

  if (!unlocked) {
    return <Navigate to="/admin" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
