// ─── User ─────────────────────────────────────────────────
export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

// ─── Participant ───────────────────────────────────────────
export interface Participant {
  id: string;
  name: string;
  stream: MediaStream | null;
  isLocal: boolean;
  isMuted: boolean;
  isCamOff: boolean;
  isScreenShare?: boolean;
}

// ─── Chat ─────────────────────────────────────────────────
export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  time: Date;
}

// ─── File ─────────────────────────────────────────────────
export interface SharedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  sharedBy: string;
  url: string | null;
  time: Date;
}

// ─── Socket Events ────────────────────────────────────────
export interface RoomParticipant {
  socketId: string;
  userId: string;
  name: string;
}

export interface MediaState {
  socketId: string;
  isMuted: boolean;
  isCamOff: boolean;
}

// ─── Connection Status ────────────────────────────────────
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';