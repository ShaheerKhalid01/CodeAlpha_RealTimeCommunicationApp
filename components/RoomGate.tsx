'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import MeetingRoom from './meeting/MeetingRoom';

interface RoomGateProps {
  roomId: string;
  userName: string;
}

type GateStatus =
  | 'checking'        // initial check-room call
  | 'password-prompt' // needs password
  | 'connecting'       // joining attempt in progress
  | 'waiting'          // in waiting room, host hasn't approved
  | 'denied'           // host denied entry
  | 'wrong-password'   // bad password entered
  | 'admitted';        // good to go — render MeetingRoom

interface WaitingPerson {
  socketId: string;
  name: string;
  requestedAt: number;
}

export default function RoomGate({ roomId, userName }: RoomGateProps) {
  const [status, setStatus]         = useState<GateStatus>('checking');
  const [password, setPassword]     = useState('');
  const [isHost, setIsHost]         = useState(false);
  const [waitingList, setWaitingList] = useState<WaitingPerson[]>([]);
  const socketRef = useRef<Socket | null>(null);

  // Stored host credentials from CreateRoomModal (only present if THIS browser created the room)
  const getHostCreds = () => {
    try {
      const raw = sessionStorage.getItem(`nexmeet_host_${roomId}`);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  useEffect(() => {
    const socket = io(window.location.origin, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      const hostCreds = getHostCreds();

      socket.emit('check-room', { roomId }, (info: { exists: boolean; hasPassword: boolean }) => {
        if (hostCreds?.isHost) {
          // We created this room — join directly with stored password
          attemptJoin(socket, hostCreds.password || '');
        } else if (info.hasPassword) {
          setStatus('password-prompt');
        } else {
          attemptJoin(socket, '');
        }
      });
    });

    socket.on('join-rejected', ({ reason }: { reason: string }) => {
      if (reason === 'wrong-password') setStatus('wrong-password');
    });

    socket.on('waiting-for-approval', () => setStatus('waiting'));

    socket.on('join-approved', () => {
      socket.emit('finalize-join', { roomId, userId: socket.id, name: userName });
    });

    socket.on('join-denied', () => setStatus('denied'));

    socket.on('join-success', ({ isHost: hostFlag }: { isHost: boolean; hostName?: string }) => {
      setIsHost(hostFlag);
      setStatus('admitted');
    });

    socket.on('waiting-room-update', (list: WaitingPerson[]) => setWaitingList(list));

    return () => {
      // Don't disconnect here if admitted — MeetingRoom takes over the same socket
      if (status !== 'admitted') socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, userName]);

  const attemptJoin = useCallback((socket: Socket, pwd: string) => {
    setStatus('connecting');
    const hostCreds = getHostCreds();
    socket.emit('join-room', {
      roomId, userId: socket.id, name: userName,
      password: pwd,
      hostToken: hostCreds?.hostToken,
    });
  }, [roomId, userName]);

  const submitPassword = () => {
    if (!password.trim() || !socketRef.current) return;
    attemptJoin(socketRef.current, password.trim());
  };

  const admitPerson = (socketId: string) => {
    socketRef.current?.emit('admit-participant', { roomId, socketId });
  };

  const denyPerson = (socketId: string) => {
    socketRef.current?.emit('deny-participant', { roomId, socketId });
  };

  // ── Render states ────────────────────────────────────────

  if (status === 'admitted' && socketRef.current) {
    return (
      <MeetingRoom
        roomId={roomId}
        userName={userName}
        externalSocket={socketRef.current}
        isHost={isHost}
        waitingList={waitingList}
        onAdmitPerson={admitPerson}
        onDenyPerson={denyPerson}
      />
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-[#0A0E1A] relative">
      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage: 'linear-gradient(rgba(0,212,170,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,170,0.04) 1px,transparent 1px)',
        backgroundSize: '48px 48px'
      }} />

      <div className="relative z-10 w-full max-w-sm rounded-2xl p-8 flex flex-col items-center gap-4 text-center"
        style={{ background: '#141928', border: '1px solid rgba(255,255,255,0.08)' }}>

        {(status === 'checking' || status === 'connecting') && (
          <>
            <div className="w-10 h-10 border-2 border-[#1e2540] border-t-[#00D4AA] rounded-full animate-spin" />
            <p className="text-sm text-[#6B7591]">
              {status === 'checking' ? 'Checking room...' : 'Joining room...'}
            </p>
          </>
        )}

        {status === 'password-prompt' && (
          <>
            <div className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(0,212,170,0.15)', border: '1px solid rgba(0,212,170,0.3)' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect x="3" y="9" width="14" height="9" rx="1.5" stroke="#00D4AA" strokeWidth="1.5"/>
                <path d="M6 9V6a4 4 0 1 1 8 0v3" stroke="#00D4AA" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="text-lg font-bold text-[#E8ECF4]">Password Required</h2>
            <p className="text-sm text-[#6B7591]">This room is protected. Enter the password to join.</p>
            <input
              className="input-field"
              type="password"
              placeholder="Room password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && submitPassword()}
              autoFocus
            />
            <button className="btn-primary w-full justify-center py-3" onClick={submitPassword} disabled={!password.trim()}>
              Join Room
            </button>
          </>
        )}

        {status === 'wrong-password' && (
          <>
            <div className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(255,71,87,0.15)', border: '1px solid rgba(255,71,87,0.3)' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <circle cx="10" cy="10" r="8" stroke="#FF4757" strokeWidth="1.5"/>
                <path d="M10 6v5M10 14v.5" stroke="#FF4757" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="text-lg font-bold text-[#E8ECF4]">Incorrect Password</h2>
            <p className="text-sm text-[#6B7591]">That password isn't right. Try again.</p>
            <input
              className="input-field"
              type="password"
              placeholder="Room password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && submitPassword()}
              autoFocus
            />
            <button className="btn-primary w-full justify-center py-3" onClick={submitPassword} disabled={!password.trim()}>
              Try Again
            </button>
          </>
        )}

        {status === 'waiting' && (
          <>
            <div className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(255,211,42,0.15)', border: '1px solid rgba(255,211,42,0.3)' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <circle cx="10" cy="10" r="8" stroke="#FFD32A" strokeWidth="1.5"/>
                <path d="M10 6v4l3 2" stroke="#FFD32A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h2 className="text-lg font-bold text-[#E8ECF4]">Waiting for Host</h2>
            <p className="text-sm text-[#6B7591]">The host will let you in soon. Please wait.</p>
            <div className="flex gap-1 mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFD32A] animate-pulse" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFD32A] animate-pulse" style={{ animationDelay: '0.2s' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFD32A] animate-pulse" style={{ animationDelay: '0.4s' }} />
            </div>
          </>
        )}

        {status === 'denied' && (
          <>
            <div className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(255,71,87,0.15)', border: '1px solid rgba(255,71,87,0.3)' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <circle cx="10" cy="10" r="8" stroke="#FF4757" strokeWidth="1.5"/>
                <path d="M7 7l6 6M13 7l-6 6" stroke="#FF4757" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="text-lg font-bold text-[#E8ECF4]">Access Denied</h2>
            <p className="text-sm text-[#6B7591]">The host didn't admit you to this room.</p>
            <a href="/" className="btn-ghost w-full justify-center py-3 mt-1">Back to Home</a>
          </>
        )}
      </div>
    </div>
  );
}