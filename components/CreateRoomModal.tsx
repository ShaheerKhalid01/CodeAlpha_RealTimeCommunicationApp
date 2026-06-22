'use client';
import { useState } from 'react';

interface CreateRoomModalProps {
  onClose: () => void;
  onCreate: (opts: { password: string; waitingRoomEnabled: boolean }) => void;
}

export default function CreateRoomModal({ onClose, onCreate }: CreateRoomModalProps) {
  const [usePassword, setUsePassword]   = useState(false);
  const [password, setPassword]         = useState('');
  const [waitingRoom, setWaitingRoom]   = useState(false);

  const handleCreate = () => {
    onCreate({
      password: usePassword ? password.trim() : '',
      waitingRoomEnabled: waitingRoom,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-7 flex flex-col gap-5"
        style={{ background: '#141928', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#E8ECF4]">Room Security</h2>
          <button onClick={onClose} className="text-[#3D4460] hover:text-[#6B7591] transition-colors">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        {/* Password toggle */}
        <div className="flex flex-col gap-2.5">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-[#E8ECF4]">Require password</span>
            <Toggle checked={usePassword} onChange={setUsePassword} />
          </label>

          {usePassword && (
            <input
              className="input-field"
              type="text"
              placeholder="Enter room password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              maxLength={32}
            />
          )}
        </div>

        {/* Waiting room toggle */}
        <label className="flex items-center justify-between cursor-pointer">
          <div className="flex flex-col">
            <span className="text-sm text-[#E8ECF4]">Enable waiting room</span>
            <span className="text-[11px] text-[#3D4460]">You'll approve each participant before they join</span>
          </div>
          <Toggle checked={waitingRoom} onChange={setWaitingRoom} />
        </label>

        <button
          className="btn-primary w-full justify-center py-3"
          onClick={handleCreate}
          disabled={usePassword && !password.trim()}
        >
          Create Room
        </button>

        <button
          className="text-xs text-[#3D4460] hover:text-[#6B7591] transition-colors text-center"
          onClick={() => onCreate({ password: '', waitingRoomEnabled: false })}
        >
          Skip — create open room instead
        </button>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-10 h-6 rounded-full relative transition-colors flex-shrink-0"
      style={{ background: checked ? '#00D4AA' : 'rgba(255,255,255,0.1)' }}
    >
      <span
        className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform"
        style={{ transform: checked ? 'translateX(18px)' : 'translateX(2px)' }}
      />
    </button>
  );
}