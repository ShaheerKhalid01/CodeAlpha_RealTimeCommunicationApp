'use client';
import { useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../lib/auth-context';

interface ProtectedRouteProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export default function ProtectedRoute({ children, fallback }: ProtectedRouteProps) {
  const { isAuthenticated, loading } = useAuth();
  const router   = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      const returnTo = encodeURIComponent(pathname + window.location.search);
      router.replace(`/login?returnTo=${returnTo}`);
    }
  }, [loading, isAuthenticated, router, pathname]);

  if (loading) return fallback || <LoadingScreen />;
  if (!isAuthenticated) return fallback || <LoadingScreen message="Redirecting to login..." />;
  return <>{children}</>;
}

function LoadingScreen({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="h-screen flex flex-col items-center justify-center bg-[#0A0E1A] gap-4">
      <div className="w-8 h-8 border-2 border-[#1e2540] border-t-[#00D4AA] rounded-full animate-spin" />
      <p className="text-sm text-[#3D4460]">{message}</p>
    </div>
  );
}