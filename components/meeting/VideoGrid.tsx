'use client';
import { useEffect, useRef, RefObject } from 'react';
import { Participant } from '../../types';

interface VideoTileProps {
  participant: Participant;
  isLocal: boolean;
}

function VideoTile({ participant, isLocal }: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && participant.stream) {
      videoRef.current.srcObject = participant.stream;
    }
  }, [participant.stream]);

  const initials = participant.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className={`relative rounded-xl overflow-hidden border transition-all ${
      isLocal ? 'border-[#00D4AA]/20' : 'border-white/[0.08]'
    } ${participant.isScreenShare ? 'col-span-full' : ''}`}
      style={{ background: '#141928', aspectRatio: '16/9' }}>

      {/* Video or Avatar */}
      {participant.stream && !participant.isCamOff ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`w-full h-full object-cover ${isLocal ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg,#141928 0%,#1e2540 100%)' }}>
          <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-semibold text-[#00D4AA]"
            style={{ background: 'rgba(0,212,170,0.15)', border: '2px solid rgba(0,212,170,0.3)' }}>
            {initials}
          </div>
        </div>
      )}

      {/* Bottom overlay */}
      <div className="absolute bottom-0 left-0 right-0 px-2.5 py-2"
        style={{ background: 'linear-gradient(transparent,rgba(0,0,0,0.7))' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-white">
            {participant.isMuted && (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2 2l8 8" stroke="#FF4757" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
            )}
            <span>{participant.name}{isLocal ? ' (You)' : ''}</span>
          </div>
          {participant.isScreenShare && (
            <span className="flex items-center gap-1 text-[10px] text-[#00D4AA] px-1.5 py-0.5 rounded-full"
              style={{ background: 'rgba(0,212,170,0.15)', border: '1px solid rgba(0,212,170,0.3)' }}>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <rect x="1" y="1.5" width="8" height="5.5" rx="1" stroke="currentColor" strokeWidth="0.8"/>
                <path d="M3.5 9h3M5 7v2" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round"/>
              </svg>
              Screen
            </span>
          )}
        </div>
      </div>

      {/* Muted indicator top-right */}
      {participant.isMuted && (
        <div className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center bg-red-500/90">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M1 1l8 8" stroke="white" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
        </div>
      )}
    </div>
  );
}

interface VideoGridProps {
  participants: Participant[];
  localVideoRef: RefObject<HTMLVideoElement>;
}

export default function VideoGrid({ participants, localVideoRef }: VideoGridProps) {
  const count = participants.length;
  const gridCols = count <= 1 ? 'grid-cols-1'
    : count === 2 ? 'grid-cols-2'
    : count <= 4 ? 'grid-cols-2'
    : 'grid-cols-3';

  return (
    <div className={`w-full h-full grid ${gridCols} gap-2 p-3 content-start`}>
      {participants.map(p => (
        <VideoTile key={p.id} participant={p} isLocal={p.isLocal} />
      ))}
    </div>
  );
}