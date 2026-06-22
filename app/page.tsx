'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import { useAuth } from '../lib/auth-context';
import CreateRoomModal from '../components/CreateRoomModal';

export default function HomePage() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [roomId, setRoomId]       = useState('');
  const [name, setName]           = useState('');
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating]   = useState(false);

  const getDisplayName = () => (isAuthenticated ? user!.name : name.trim());

  const openCreateModal = () => {
    if (!isAuthenticated && !name.trim()) return alert('Apna naam dalen');
    setShowModal(true);
  };

  const createRoom = async (opts: { password: string; waitingRoomEnabled: boolean }) => {
    setCreating(true);
    const id = Math.random().toString(36).slice(2, 9).toUpperCase();
    const hostName = getDisplayName();

    // Connect briefly to register room metadata before navigating
    const socket = io(window.location.origin, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      socket.emit('create-room', {
        roomId: id,
        hostName,
        password: opts.password,
        waitingRoomEnabled: opts.waitingRoomEnabled,
      }, (res: { success: boolean; hostToken: string }) => {
        // Store the persistent host token — this proves host identity even
        // after this socket disconnects and RoomGate opens a fresh one.
        sessionStorage.setItem(`nexmeet_host_${id}`, JSON.stringify({
          isHost: true,
          password: opts.password,
          hostToken: res.hostToken,
        }));
        socket.disconnect();
        const params = new URLSearchParams();
        if (!isAuthenticated) params.set('name', name.trim());
        router.push(`/room/${id}${params.toString() ? `?${params}` : ''}`);
      });
    });
  };

  const joinRoom = () => {
    if (!roomId.trim()) return alert('Room ID dalen');
    if (!isAuthenticated && !name.trim()) return alert('Apna naam dalen');
    const params = new URLSearchParams();
    if (!isAuthenticated) params.set('name', name.trim());
    router.push(`/room/${roomId.trim()}${params.toString() ? `?${params}` : ''}`);
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col bg-[#0A0E1A]">
      {/* Grid bg */}
      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage: 'linear-gradient(rgba(0,212,170,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,170,0.04) 1px,transparent 1px)',
        backgroundSize: '48px 48px'
      }} />
      {/* Glow orb */}
      <div className="fixed -top-48 -right-24 w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle,rgba(0,212,170,0.08) 0%,transparent 70%)' }} />

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-10 h-16 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="8" fill="rgba(0,212,170,0.15)" stroke="rgba(0,212,170,0.4)" strokeWidth="1"/>
            <path d="M7 10h8M7 14h6M7 18h4" stroke="#00D4AA" strokeWidth="2" strokeLinecap="round"/>
            <circle cx="20" cy="10" r="3" fill="#00D4AA"/>
          </svg>
          <span className="text-lg font-bold tracking-tight">NexMeet</span>
        </div>

        <div className="flex items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-[#00D4AA]"
                  style={{ background: 'rgba(0,212,170,0.15)', border: '1px solid rgba(0,212,170,0.3)' }}>
                  {user?.name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()}
                </div>
                <span className="text-sm text-[#6B7591] max-w-[140px] truncate">{user?.name}</span>
              </div>
              <button className="btn-ghost text-sm px-3 py-1.5" onClick={logout}>Sign Out</button>
            </>
          ) : (
            <>
              <a href="/login" className="btn-ghost text-sm px-3 py-1.5">Sign In</a>
              <a href="/register" className="btn-primary text-sm px-3 py-1.5">Sign Up</a>
            </>
          )}
        </div>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-16 text-center relative z-10">
        <div className="badge mb-7">
          <span className="live-dot" />
          WebRTC Powered · End-to-End Encrypted
        </div>

        <h1 className="text-5xl md:text-6xl font-bold tracking-tight leading-[1.1] mb-5">
          Collaborate Without<br />
          <span className="bg-gradient-to-r from-[#00D4AA] to-[#5352ED] bg-clip-text text-transparent">
            Boundaries
          </span>
        </h1>

        <p className="text-base text-[#6B7591] mb-10 leading-relaxed">
          Video calls, screen sharing, live whiteboard, and file sharing —<br />
          all in one encrypted workspace.
        </p>

        {/* Card */}
        <div className="glass rounded-2xl w-full max-w-md">
          <div className="p-7 flex flex-col gap-4">

            {isAuthenticated ? (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm text-[#6B7591]"
                style={{ background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.2)' }}>
                <span>👋</span>
                <span>Assalamu Alaikum, <strong className="text-[#00D4AA]">{user?.name.split(' ')[0]}</strong>!</span>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-[#6B7591]">Your Name</label>
                <input
                  className="input-field"
                  placeholder="e.g. Shaheer Khalid"
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <div className="flex-1 h-px bg-white/[0.08]" />
              <span className="text-xs text-[#3D4460]">Create or Join</span>
              <div className="flex-1 h-px bg-white/[0.08]" />
            </div>

            <button className="btn-primary w-full justify-center py-3" onClick={openCreateModal} disabled={creating}>
              {creating ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-black/20 border-t-black/60 rounded-full animate-spin" />
                  Creating...
                </span>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
                    <path d="M8 5v6M5 8h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  Create New Room
                </>
              )}
            </button>

            <div className="flex gap-2">
              <input
                className="input-field flex-1"
                placeholder="Room ID (e.g. ABC1234)"
                value={roomId}
                onChange={e => setRoomId(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === 'Enter' && joinRoom()}
              />
              <button className="btn-ghost px-4 py-2.5" onClick={joinRoom}>Join</button>
            </div>
          </div>
        </div>

        {/* Pills */}
        <div className="flex flex-wrap gap-2 justify-center mt-8">
          {['Video Conferencing','Screen Share','Live Whiteboard','File Sharing','Encrypted','Chat','Waiting Room'].map(f => (
            <span key={f} className="px-3 py-1.5 rounded-full text-xs text-[#6B7591] border border-white/[0.08]"
              style={{ background: 'rgba(255,255,255,0.03)' }}>
              {f}
            </span>
          ))}
        </div>
      </main>

      {showModal && (
        <CreateRoomModal
          onClose={() => setShowModal(false)}
          onCreate={createRoom}
        />
      )}
    </div>
  );
}