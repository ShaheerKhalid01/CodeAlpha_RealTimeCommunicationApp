'use client';
import { Participant } from '../../types';

interface ParticipantsPanelProps {
  participants: Participant[];
  localUserId: string | null;
}

export default function ParticipantsPanel({ participants, localUserId }: ParticipantsPanelProps) {
  // Local participant pehle, phir baaki naam se sorted
  const sorted = [...participants].sort((a, b) => {
    if (a.isLocal) return -1;
    if (b.isLocal) return 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* Header count */}
      <div className="px-3.5 py-3 border-b border-white/[0.08]">
        <p className="text-xs text-[#6B7591] font-medium">
          {participants.length} {participants.length === 1 ? 'participant' : 'participants'} in this room
        </p>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-1">
        {sorted.map(p => (
          <ParticipantRow key={p.id} participant={p} />
        ))}
      </div>
    </div>
  );
}

function ParticipantRow({ participant }: { participant: Participant }) {
  const initials = participant.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div
      className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors hover:bg-white/[0.03]"
    >
      {/* Avatar */}
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold flex-shrink-0 relative"
        style={{ background: 'rgba(0,212,170,0.15)', border: '1px solid rgba(0,212,170,0.3)', color: '#00D4AA' }}
      >
        {initials}
        {/* Online dot */}
        <span
          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
          style={{ background: '#00D4AA', borderColor: '#141928' }}
        />
      </div>

      {/* Name + badges */}
      <div className="flex-1 min-w-0 flex items-center gap-1.5">
        <span className="text-[13px] text-[#E8ECF4] truncate">
          {participant.name}{participant.isLocal ? ' (You)' : ''}
        </span>
        {participant.isScreenShare && (
          <span
            className="text-[9px] px-1.5 py-0.5 rounded-full flex-shrink-0 font-medium"
            style={{ background: 'rgba(83,82,237,0.15)', color: '#5352ED', border: '1px solid rgba(83,82,237,0.3)' }}
          >
            Presenting
          </span>
        )}
      </div>

      {/* Status icons */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {/* Mic status */}
        {participant.isMuted ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-[#FF4757]">
            <path d="M7 1.5a2.3 2.3 0 0 1 2.3 2.3v1.5M4.7 4.2V3.8A2.3 2.3 0 0 1 8.7 2.3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
            <path d="M2.3 7a4.7 4.7 0 0 0 9 2M11.7 7" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
            <path d="M2 2l10 10" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-[#6B7591]">
            <rect x="4.7" y="1" width="4.6" height="7" rx="2.3" stroke="currentColor" strokeWidth="1.1"/>
            <path d="M2.3 7a4.7 4.7 0 0 0 9.4 0M7 11.7v1.5M5.5 13.2h3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
          </svg>
        )}

        {/* Camera status */}
        {participant.isCamOff ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-[#FF4757]">
            <path d="M8.5 5.5l3-1.5v6l-3-1.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/>
            <rect x="1" y="4" width="7.5" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.1"/>
            <path d="M1 1l12 12" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-[#6B7591]">
            <path d="M8.5 5.5l3-1.5v6l-3-1.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/>
            <rect x="1" y="4" width="7.5" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.1"/>
          </svg>
        )}
      </div>
    </div>
  );
}