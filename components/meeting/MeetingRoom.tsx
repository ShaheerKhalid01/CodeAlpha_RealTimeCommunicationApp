'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { WebRTCManager } from '../../lib/webrtc';
import { Participant, ChatMessage, SharedFile, ConnectionStatus, RoomParticipant } from '../../types';
import VideoGrid from './VideoGrid';
import Sidebar from './Sidebar';
import Whiteboard from '../whiteboard/Whiteboard';
import ControlBar from './ControlBar';
import ParticipantsPanel from './ParticipantsPanel';
import WaitingRoomPanel from './WaitingRoomPanel';
import ToastNotifications, { useToasts } from './ToastNotifications';
import { useRecorder } from '../../lib/useRecorder';

interface WaitingPerson {
  socketId: string;
  name: string;
  requestedAt: number;
}

interface MeetingRoomProps {
  roomId: string;
  userName: string;
  externalSocket?: Socket;
  isHost?: boolean;
  waitingList?: WaitingPerson[];
  onAdmitPerson?: (socketId: string) => void;
  onDenyPerson?: (socketId: string) => void;
}

export default function MeetingRoom({
  roomId, userName, externalSocket, isHost = false,
  waitingList = [], onAdmitPerson, onDenyPerson,
}: MeetingRoomProps) {
  const [participants, setParticipants]         = useState<Participant[]>([]);
  const [messages, setMessages]                 = useState<ChatMessage[]>([]);
  const [files, setFiles]                       = useState<SharedFile[]>([]);
  const [localStream, setLocalStream]           = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream]         = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted]                   = useState(false);
  const [isCamOff, setIsCamOff]                 = useState(false);
  const [isScreenSharing, setIsScreenSharing]   = useState(false);
  const [activePanel, setActivePanel]           = useState<'chat' | 'whiteboard' | 'files' | 'participants'>('chat');
  const [sidebarOpen, setSidebarOpen]           = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [copied, setCopied]                     = useState(false);

  const socketRef      = useRef<Socket | null>(null);
  const webrtcRef      = useRef<WebRTCManager | null>(null);
  const localVideoRef  = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const isMutedRef     = useRef(false);
  const isCamOffRef    = useRef(false);

  const { toasts, pushToast } = useToasts();
  const {
    status: recordingStatus,
    duration: recordingDuration,
    error: recordingError,
    startRecording,
    stopRecording,
  } = useRecorder(localStream);

  const setParticipantStream = useCallback((peerId: string, stream: MediaStream) => {
    setParticipants(prev => prev.map(p => p.id === peerId ? { ...p, stream } : p));
  }, []);

  const removeParticipant = useCallback((peerId: string) => {
    setParticipants(prev => prev.filter(p => p.id !== peerId));
  }, []);

  // ── 1. Media init ─────────────────────────────────────────
  useEffect(() => {
    const initMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        localStreamRef.current = stream;
        setLocalStream(stream);
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } catch {
        try {
          const audio = await navigator.mediaDevices.getUserMedia({ audio: true });
          localStreamRef.current = audio;
          setLocalStream(audio);
          setIsCamOff(true); isCamOffRef.current = true;
        } catch { setConnectionStatus('error'); }
      }
    };
    initMedia();
    return () => { localStreamRef.current?.getTracks().forEach(t => t.stop()); };
  }, []);

  // ── 2. Socket + WebRTC ────────────────────────────────────
  useEffect(() => {
    // Reuse the socket from RoomGate (already joined the room there)
    // or create a fresh one if MeetingRoom is used standalone.
    const socket = externalSocket ?? io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;
    const alreadyConnected = !!externalSocket && socket.connected;

    const setupWebRTCAndJoin = () => {
      setConnectionStatus('connected');
      webrtcRef.current = new WebRTCManager(
        socket,
        localStreamRef.current,
        setParticipantStream,
        removeParticipant
      );
      if (!externalSocket) {
        // Standalone mode (no RoomGate) — join directly, no password/waiting room
        socket.emit('join-room', { roomId, userId: socket.id, name: userName });
      } else {
        // RoomGate already completed the join — just ask for the current list
        socket.emit('get-participants', { roomId });
      }
    };

    if (alreadyConnected) {
      setupWebRTCAndJoin();
    } else {
      socket.on('connect', setupWebRTCAndJoin);
    }

    socket.on('disconnect', () => setConnectionStatus('disconnected'));
    socket.on('connect_error', () => setConnectionStatus('error'));

    socket.on('room-participants', (list: RoomParticipant[]) => {
      const others = list.filter(p => p.socketId !== socket.id);
      setParticipants(prev => {
        const local = prev.find(p => p.isLocal) || {
          id: socket.id!, name: userName,
          stream: localStreamRef.current, isLocal: true,
          isMuted: false, isCamOff: false,
        };
        return [local, ...others.map(p => ({
          id: p.socketId, name: p.name,
          stream: null, isLocal: false,
          isMuted: false, isCamOff: false,
        }))];
      });
      others.forEach(p => webrtcRef.current?.callPeer(p.socketId));
    });

    socket.on('user-joined', ({ socketId, name }: { socketId: string; name: string }) => {
      setParticipants(prev => {
        if (prev.find(p => p.id === socketId)) return prev;
        return [...prev, { id: socketId, name, stream: null, isLocal: false, isMuted: false, isCamOff: false }];
      });
      pushToast('join', name);
    });

    socket.on('user-left', ({ socketId, name }: { socketId: string; name: string }) => {
      webrtcRef.current?.removePeer(socketId);
      removeParticipant(socketId);
      if (name) pushToast('leave', name);
    });

    socket.on('message', (msg: ChatMessage) => setMessages(prev => [...prev, msg]));

    socket.on('media-state', ({ socketId, isMuted, isCamOff }: { socketId: string; isMuted: boolean; isCamOff: boolean }) => {
      setParticipants(prev => prev.map(p => p.id === socketId ? { ...p, isMuted, isCamOff } : p));
    });

    socket.on('screen-share-start', ({ socketId }: { socketId: string }) => {
      setParticipants(prev => prev.map(p => p.id === socketId ? { ...p, isScreenShare: true } : p));
    });
    socket.on('screen-share-end', ({ socketId }: { socketId: string }) => {
      setParticipants(prev => prev.map(p => p.id === socketId ? { ...p, isScreenShare: false } : p));
    });

    socket.on('file-shared', (fileInfo: SharedFile) => setFiles(prev => [...prev, fileInfo]));

    return () => {
      webrtcRef.current?.destroy();
      // Only disconnect if we created this socket ourselves.
      // externalSocket is owned by RoomGate / leaveRoom disconnects it explicitly.
      if (!externalSocket) socket.disconnect();
    };
  }, [roomId, userName, externalSocket, setParticipantStream, removeParticipant, pushToast]);

  // ── 3. Self participant ───────────────────────────────────
  useEffect(() => {
    if (!localStream) return;
    if (webrtcRef.current) webrtcRef.current.localStream = localStream;
    setParticipants(prev => {
      const myId = socketRef.current?.id || 'local';
      if (prev.find(p => p.isLocal)) return prev.map(p => p.isLocal ? { ...p, stream: localStream } : p);
      return [{ id: myId, name: userName, stream: localStream, isLocal: true, isMuted: false, isCamOff: false }, ...prev];
    });
  }, [localStream, userName]);

  // ── 4. Recording error toast ──────────────────────────────
  useEffect(() => {
    if (recordingError) pushToast('info', recordingError);
  }, [recordingError, pushToast]);

  // ── Controls ──────────────────────────────────────────────
  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const next = !isMutedRef.current;
    isMutedRef.current = next;
    localStreamRef.current.getAudioTracks().forEach(t => { t.enabled = !next; });
    setIsMuted(next);
    setParticipants(prev => prev.map(p => p.isLocal ? { ...p, isMuted: next } : p));
    socketRef.current?.emit('media-state', { roomId, isMuted: next, isCamOff: isCamOffRef.current });
  }, [roomId]);

  const toggleCamera = useCallback(() => {
    if (!localStreamRef.current) return;
    const next = !isCamOffRef.current;
    isCamOffRef.current = next;
    localStreamRef.current.getVideoTracks().forEach(t => { t.enabled = !next; });
    setIsCamOff(next);
    setParticipants(prev => prev.map(p => p.isLocal ? { ...p, isCamOff: next } : p));
    socketRef.current?.emit('media-state', { roomId, isMuted: isMutedRef.current, isCamOff: next });
  }, [roomId]);

  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      screenStream?.getTracks().forEach(t => t.stop());
      setScreenStream(null); setIsScreenSharing(false);
      webrtcRef.current?.updateStream(localStreamRef.current!);
      setParticipants(prev => prev.map(p => p.isLocal ? { ...p, stream: localStreamRef.current, isScreenShare: false } : p));
      socketRef.current?.emit('screen-share-end', { roomId });
    } else {
      try {
        const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: true });
        setScreenStream(screen); setIsScreenSharing(true);
        webrtcRef.current?.updateStream(screen);
        setParticipants(prev => prev.map(p => p.isLocal ? { ...p, stream: screen, isScreenShare: true } : p));
        socketRef.current?.emit('screen-share-start', { roomId });
        screen.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false); setScreenStream(null);
          webrtcRef.current?.updateStream(localStreamRef.current!);
          setParticipants(prev => prev.map(p => p.isLocal ? { ...p, stream: localStreamRef.current, isScreenShare: false } : p));
          socketRef.current?.emit('screen-share-end', { roomId });
        };
      } catch (err: any) {
        if (err.name !== 'NotAllowedError') console.error('[ScreenShare]', err);
      }
    }
  }, [isScreenSharing, screenStream, roomId]);

  const sendMessage = useCallback((text: string) => {
    if (!text.trim()) return;
    const msg: ChatMessage = { id: Date.now().toString(), sender: userName, text: text.trim(), time: new Date() };
    setMessages(prev => [...prev, msg]);
    socketRef.current?.emit('message', { roomId, message: msg });
  }, [userName, roomId]);

  const shareFile = useCallback((file: File) => {
    const entry: SharedFile = {
      id: Date.now().toString(), name: file.name,
      size: file.size, type: file.type,
      sharedBy: userName, url: URL.createObjectURL(file),
      time: new Date(),
    };
    setFiles(prev => [...prev, entry]);
    socketRef.current?.emit('file-shared', { roomId, fileInfo: { ...entry, url: null } });
  }, [userName, roomId]);

  const toggleRecording = useCallback(() => {
    if (recordingStatus === 'recording' || recordingStatus === 'paused') {
      stopRecording();
    } else if (recordingStatus === 'idle' || recordingStatus === 'stopped') {
      startRecording();
    }
  }, [recordingStatus, startRecording, stopRecording]);

  const leaveRoom = useCallback(() => {
    webrtcRef.current?.destroy();
    socketRef.current?.disconnect();
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    screenStream?.getTracks().forEach(t => t.stop());
    window.location.href = '/';
  }, [screenStream]);

  const copyRoomId = useCallback(() => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [roomId]);

  // ── Render ────────────────────────────────────────────────
  return (
    <div className="h-screen flex flex-col bg-[#0A0E1A] overflow-hidden">

      <ToastNotifications toasts={toasts} />

      {isHost && onAdmitPerson && onDenyPerson && (
        <WaitingRoomPanel
          waitingList={waitingList}
          onAdmit={onAdmitPerson}
          onDeny={onDenyPerson}
        />
      )}

      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 h-[52px] bg-[#141928] border-b border-white/[0.08] flex-shrink-0 z-10">
        <div className="flex items-center gap-2.5">
          <svg width="18" height="18" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="6" fill="rgba(0,212,170,0.15)" stroke="rgba(0,212,170,0.3)" strokeWidth="1"/>
            <path d="M7 10h8M7 14h6M7 18h4" stroke="#00D4AA" strokeWidth="1.5" strokeLinecap="round"/>
            <circle cx="20" cy="10" r="2.5" fill="#00D4AA"/>
          </svg>
          <span className="font-bold text-[15px] tracking-tight">NexMeet</span>
          <span className="w-1 h-1 rounded-full bg-[#3D4460]" />
          <span className="font-mono text-[13px] text-[#00D4AA] tracking-widest font-medium">{roomId}</span>

          {connectionStatus === 'connected'    && <span className="badge"><span className="live-dot"/>Live</span>}
          {connectionStatus === 'connecting'   && <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-yellow-500/10 text-yellow-400 border border-yellow-500/30">Connecting...</span>}
          {connectionStatus === 'error'        && <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-red-500/10 text-red-400 border border-red-500/30">Error</span>}
          {connectionStatus === 'disconnected' && <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-red-500/10 text-red-400 border border-red-500/30">Disconnected</span>}
        </div>

        <div className="flex items-center gap-3">
          <button
            className="flex items-center gap-1.5 text-[13px] text-[#6B7591] hover:text-[#00D4AA] transition-colors"
            onClick={() => { setSidebarOpen(true); setActivePanel('participants'); }}
            title="View participants"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <circle cx="5" cy="4" r="2.5" stroke="currentColor" strokeWidth="1.2"/>
              <path d="M1 12c0-2.2 1.8-4 4-4s4 1.8 4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
              <circle cx="10" cy="4" r="2" stroke="currentColor" strokeWidth="1.2"/>
              <path d="M12 12c0-1.7-1.3-3-3-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
            </svg>
            {participants.length}
          </button>
          <button className="btn-ghost !py-1.5 !px-3 !text-xs" onClick={copyRoomId}>
            {copied ? '✓ Copied!' : 'Copy ID'}
          </button>
        </div>
      </header>

      {/* Main */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <VideoGrid participants={participants} localVideoRef={localVideoRef} />
        </div>

        {sidebarOpen && (
          <aside className="w-80 flex-shrink-0 flex flex-col bg-[#141928] border-l border-white/[0.08]">
            {/* Tabs */}
            <div className="flex border-b border-white/[0.08] px-1 gap-0.5">
              {(['chat','participants','whiteboard','files'] as const).map(tab => (
                <button key={tab} onClick={() => setActivePanel(tab)}
                  className={`flex-1 flex items-center justify-center gap-1 py-2.5 text-[11px] font-medium border-b-2 transition-all mb-[-1px] ${
                    activePanel === tab
                      ? 'text-[#00D4AA] border-[#00D4AA]'
                      : 'text-[#3D4460] border-transparent hover:text-[#6B7591]'
                  }`}>
                  {tab === 'chat' && '💬'}
                  {tab === 'participants' && '👥'}
                  {tab === 'whiteboard' && '🎨'}
                  {tab === 'files' && '📁'}
                  <span className="capitalize hidden sm:inline">{tab === 'participants' ? 'People' : tab}</span>
                  {tab === 'participants' && (
                    <span className="text-[10px] text-[#3D4460]">({participants.length})</span>
                  )}
                  {tab === 'chat' && messages.length > 0 && activePanel !== 'chat' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00D4AA]" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-hidden flex flex-col">
              {activePanel === 'chat'         && <Sidebar messages={messages} onSend={sendMessage} userName={userName} />}
              {activePanel === 'participants' && <ParticipantsPanel participants={participants} localUserId={socketRef.current?.id ?? null} />}
              {activePanel === 'whiteboard'   && <Whiteboard socket={socketRef.current} roomId={roomId} />}
              {activePanel === 'files'        && <FilesPanel files={files} onShare={shareFile} />}
            </div>
          </aside>
        )}
      </div>

      {/* Controls */}
      <ControlBar
        isMuted={isMuted} isCamOff={isCamOff}
        isScreenSharing={isScreenSharing} sidebarOpen={sidebarOpen}
        recordingStatus={recordingStatus} recordingDuration={recordingDuration}
        onToggleMute={toggleMute} onToggleCamera={toggleCamera}
        onToggleScreen={toggleScreenShare}
        onToggleSidebar={() => setSidebarOpen(p => !p)}
        onToggleRecording={toggleRecording}
        onLeave={leaveRoom}
      />
    </div>
  );
}

// ── Files Panel ────────────────────────────────────────────
function FilesPanel({ files, onShare }: { files: SharedFile[]; onShare: (f: File) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fmt = (b: number) => b < 1024 ? b+'B' : b < 1048576 ? (b/1024).toFixed(1)+'KB' : (b/1048576).toFixed(1)+'MB';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div onClick={() => fileInputRef.current?.click()}
        className="flex flex-col items-center gap-1.5 m-3 p-5 border-[1.5px] border-dashed border-[#00D4AA]/30 rounded-xl bg-[#00D4AA]/10 cursor-pointer hover:bg-[#00D4AA]/15 transition-colors text-sm text-[#6B7591]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="#00D4AA" strokeWidth="1.5" strokeLinecap="round"/>
          <polyline points="17 8 12 3 7 8" stroke="#00D4AA" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="12" y1="3" x2="12" y2="15" stroke="#00D4AA" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        <span>Click to share a file</span>
        <span className="text-[11px] text-[#3D4460]">Max 50MB</span>
        <input ref={fileInputRef} type="file" className="hidden" onChange={e => { const f = e.target.files?.[0]; if(f) onShare(f); }}/>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3 flex flex-col gap-1.5">
        {files.length === 0 && <p className="text-center text-[#3D4460] text-sm py-6">No files shared yet</p>}
        {files.map(f => (
          <a key={f.id} href={f.url ?? '#'} download={f.name}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-white/[0.08] hover:border-[#00D4AA]/30 transition-colors no-underline"
            style={{ background: 'rgba(255,255,255,0.03)' }}>
            <span className="text-xl">{f.type?.startsWith('image/') ? '🖼️' : f.type === 'application/pdf' ? '📄' : '📎'}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] text-[#E8ECF4] truncate">{f.name}</p>
              <p className="text-[11px] text-[#3D4460]">{fmt(f.size)} · {f.sharedBy}</p>
            </div>
            {f.url && (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="flex-shrink-0 text-[#3D4460]">
                <path d="M7 1v8M3 6l4 4 4-4M2 12h10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
            )}
          </a>
        ))}
      </div>
    </div>
  );
}