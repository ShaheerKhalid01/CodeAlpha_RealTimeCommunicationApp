'use client';
import { RecordingStatus, formatDuration } from '../../lib/useRecorder';

interface ControlBarProps {
  isMuted: boolean;
  isCamOff: boolean;
  isScreenSharing: boolean;
  sidebarOpen: boolean;
  recordingStatus: RecordingStatus;
  recordingDuration: number;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onToggleScreen: () => void;
  onToggleSidebar: () => void;
  onToggleRecording: () => void;
  onLeave: () => void;
}

interface IconBtnProps {
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  title: string;
  children: React.ReactNode;
}

function IconBtn({ onClick, active, danger, title, children }: IconBtnProps) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${
        danger
          ? 'bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/25'
          : active
            ? 'bg-[#00D4AA]/15 text-[#00D4AA] border-[#00D4AA]/30'
            : 'bg-white/[0.04] text-[#6B7591] border-white/[0.08] hover:border-[#00D4AA]/30 hover:text-[#00D4AA]'
      }`}>
      {children}
    </button>
  );
}

export default function ControlBar({
  isMuted, isCamOff, isScreenSharing, sidebarOpen,
  recordingStatus, recordingDuration,
  onToggleMute, onToggleCamera, onToggleScreen, onToggleSidebar, onToggleRecording, onLeave
}: ControlBarProps) {

  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isRecording   = recordingStatus === 'recording';
  const isPaused      = recordingStatus === 'paused';
  const isRequesting  = recordingStatus === 'requesting';
  const isActiveState = isRecording || isPaused;

  return (
    <div className="flex items-center justify-between px-5 h-[68px] bg-[#141928] border-t border-white/[0.08] flex-shrink-0 z-10">

      {/* Left — time or recording indicator */}
      <div className="flex-1">
        {isActiveState ? (
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{
                background: isPaused ? '#FFD32A' : '#FF4757',
                animation: isPaused ? 'none' : 'pulse-dot 1.5s ease-in-out infinite',
              }}
            />
            <span className="font-mono text-[13px] text-[#E8ECF4] tracking-wide">
              {formatDuration(recordingDuration)}
            </span>
            <span className="text-[11px] text-[#6B7591]">{isPaused ? 'Paused' : 'Recording'}</span>
          </div>
        ) : (
          <span className="font-mono text-[13px] text-[#3D4460] tracking-wide">{time}</span>
        )}
      </div>

      {/* Center — controls */}
      <div className="flex items-center gap-2">

        {/* Mic */}
        <IconBtn onClick={onToggleMute} danger={isMuted} title={isMuted ? 'Unmute' : 'Mute'}>
          {isMuted ? (
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M9 2a3 3 0 0 1 3 3v2M6 5.5V5a3 3 0 0 1 5.2-2M3 9a6 6 0 0 0 11.5 2.5M9 15v2M7 17h4M3 3l12 12"
                stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <rect x="6" y="1" width="6" height="9" rx="3" stroke="currentColor" strokeWidth="1.5"/>
              <path d="M3 9a6 6 0 0 0 12 0M9 15v2M7 17h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          )}
        </IconBtn>

        {/* Camera */}
        <IconBtn onClick={onToggleCamera} danger={isCamOff} title={isCamOff ? 'Start Camera' : 'Stop Camera'}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M11 7l4-2v8l-4-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <rect x="1" y="5" width="10" height="8" rx="2" stroke="currentColor" strokeWidth="1.5"/>
            {isCamOff && <path d="M1 1l16 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>}
          </svg>
        </IconBtn>

        {/* Screen Share */}
        <IconBtn onClick={onToggleScreen} active={isScreenSharing} title={isScreenSharing ? 'Stop Sharing' : 'Share Screen'}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect x="1" y="2" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M6 16h6M9 13v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            {isScreenSharing && <circle cx="9" cy="7.5" r="2.5" fill="currentColor"/>}
          </svg>
        </IconBtn>

        {/* Separator */}
        <div className="w-px h-6 bg-white/[0.08] mx-1" />

        {/* Recording */}
        <button
          onClick={onToggleRecording}
          disabled={isRequesting}
          title={isActiveState ? 'Stop Recording' : 'Start Recording'}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border disabled:opacity-50 ${
            isActiveState
              ? 'bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/25'
              : 'bg-white/[0.04] text-[#6B7591] border-white/[0.08] hover:border-red-500/30 hover:text-red-400'
          }`}
        >
          {isRequesting ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="animate-spin">
              <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="28" strokeDashoffset="10" strokeLinecap="round"/>
            </svg>
          ) : isActiveState ? (
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <rect x="2" y="2" width="10" height="10" rx="1.5" fill="currentColor"/>
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="6" fill="currentColor"/>
            </svg>
          )}
        </button>

        {/* Separator */}
        <div className="w-px h-6 bg-white/[0.08] mx-1" />

        {/* Sidebar toggle */}
        <IconBtn onClick={onToggleSidebar} active={sidebarOpen} title={sidebarOpen ? 'Hide Panel' : 'Show Panel'}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M3 5h12M3 9h8M3 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </IconBtn>

        {/* Separator */}
        <div className="w-px h-6 bg-white/[0.08] mx-1" />

        {/* Leave */}
        <button onClick={onLeave}
          className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all text-red-400 border border-red-500/30 bg-red-500/15 hover:bg-red-500/25">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9 1H13V13H9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
            <path d="M6 9l3-3-3-3M9 7H2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Leave
        </button>
      </div>

      {/* Right — encrypted badge */}
      <div className="flex-1 flex justify-end">
        <span className="flex items-center gap-1.5 text-[11px] text-[#00D4AA] font-medium">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <rect x="2" y="5" width="8" height="6" rx="1" stroke="currentColor" strokeWidth="1"/>
            <path d="M4 5V3.5a2 2 0 1 1 4 0V5" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
          </svg>
          Encrypted
        </span>
      </div>
    </div>
  );
}