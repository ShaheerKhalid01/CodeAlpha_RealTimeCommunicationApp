'use client';
import { useState, useCallback, useRef, useEffect } from 'react';

export interface Toast {
  id: string;
  type: 'join' | 'leave' | 'info';
  name: string;
}

interface ToastNotificationsProps {
  toasts: Toast[];
}

/**
 * ToastNotifications — pure display component
 *
 * Auto-removes itself isn't here — parent (useToasts hook) owns the timer.
 * This component just renders the stack, top-right, newest on top.
 */
export default function ToastNotifications({ toasts }: ToastNotificationsProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-16 right-4 z-50 flex flex-col gap-2 pointer-events-none" style={{ maxWidth: '280px' }}>
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const initials = toast.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div
      className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl fade-in pointer-events-auto"
      style={{
        background: '#141928',
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
      }}
    >
      {/* Avatar */}
      <div
        className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold flex-shrink-0"
        style={
          toast.type === 'join'
            ? { background: 'rgba(0,212,170,0.15)', border: '1px solid rgba(0,212,170,0.3)', color: '#00D4AA' }
            : toast.type === 'info'
              ? { background: 'rgba(255,71,87,0.15)', border: '1px solid rgba(255,71,87,0.3)', color: '#FF4757' }
              : { background: 'rgba(107,117,145,0.15)', border: '1px solid rgba(107,117,145,0.3)', color: '#6B7591' }
        }
      >
        {toast.type === 'info' ? (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1"/>
            <path d="M6 4v3M6 8.5v.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
          </svg>
        ) : initials}
      </div>

      {/* Text */}
      <div className="flex items-center gap-1.5 text-[13px]">
        {toast.type === 'info' ? (
          <span className="font-medium text-[#E8ECF4]">{toast.name}</span>
        ) : (
          <>
            <span className="font-medium text-[#E8ECF4]">{toast.name}</span>
            <span className="text-[#6B7591]">
              {toast.type === 'join' ? 'joined' : 'left'}
            </span>
          </>
        )}
      </div>

      {/* Status dot */}
      {toast.type !== 'info' && (
        <span
          className="w-1.5 h-1.5 rounded-full flex-shrink-0 ml-auto"
          style={{ background: toast.type === 'join' ? '#00D4AA' : '#3D4460' }}
        />
      )}
    </div>
  );
}

/**
 * useToasts — hook that manages the toast queue with auto-dismiss
 *
 * Usage:
 *   const { toasts, pushToast } = useToasts();
 *   pushToast('join', 'Ahmed Khan');
 *   <ToastNotifications toasts={toasts} />
 */
export function useToasts(durationMs: number = 4000) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const pushToast = useCallback((type: Toast['type'], name: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev, { id, type, name }]);

    const timer = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
      timers.current.delete(id);
    }, durationMs);

    timers.current.set(id, timer);
  }, [durationMs]);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      timers.current.forEach(timer => clearTimeout(timer));
      timers.current.clear();
    };
  }, []);

  return { toasts, pushToast };
}