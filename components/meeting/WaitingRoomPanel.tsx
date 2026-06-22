'use client';

interface WaitingPerson {
  socketId: string;
  name: string;
  requestedAt: number;
}

interface WaitingRoomPanelProps {
  waitingList: WaitingPerson[];
  onAdmit: (socketId: string) => void;
  onDeny: (socketId: string) => void;
}

/**
 * WaitingRoomPanel — floating card shown only to the host when
 * one or more people are waiting to be let into the room.
 */
export default function WaitingRoomPanel({ waitingList, onAdmit, onDeny }: WaitingRoomPanelProps) {
  if (waitingList.length === 0) return null;

  return (
    <div
      className="fixed bottom-24 right-4 z-40 w-72 rounded-xl overflow-hidden fade-in"
      style={{ background: '#141928', border: '1px solid rgba(255,211,42,0.3)', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3.5 py-2.5" style={{ background: 'rgba(255,211,42,0.1)' }}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <circle cx="7" cy="7" r="6" stroke="#FFD32A" strokeWidth="1.2"/>
          <path d="M7 4v3l2 1.5" stroke="#FFD32A" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <span className="text-xs font-semibold text-[#FFD32A]">
          {waitingList.length} waiting to join
        </span>
      </div>

      {/* List */}
      <div className="max-h-60 overflow-y-auto">
        {waitingList.map(person => (
          <div key={person.socketId} className="flex items-center gap-2.5 px-3.5 py-2.5 border-t border-white/[0.06]">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold flex-shrink-0"
              style={{ background: 'rgba(255,211,42,0.15)', border: '1px solid rgba(255,211,42,0.3)', color: '#FFD32A' }}
            >
              {person.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <span className="flex-1 min-w-0 text-[13px] text-[#E8ECF4] truncate">{person.name}</span>

            <button
              onClick={() => onDeny(person.socketId)}
              title="Deny"
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
              style={{ background: 'rgba(255,71,87,0.15)', color: '#FF4757', border: '1px solid rgba(255,71,87,0.3)' }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </button>

            <button
              onClick={() => onAdmit(person.socketId)}
              title="Admit"
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
              style={{ background: 'rgba(0,212,170,0.15)', color: '#00D4AA', border: '1px solid rgba(0,212,170,0.3)' }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2.5 6l2.5 2.5L9.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}