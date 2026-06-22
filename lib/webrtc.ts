import { Socket } from 'socket.io-client';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

type OnRemoteStream = (peerId: string, stream: MediaStream) => void;
type OnPeerLeft    = (peerId: string) => void;

export class WebRTCManager {
  socket: Socket;
  localStream: MediaStream | null;
  private onRemoteStream: OnRemoteStream;
  private onPeerLeft: OnPeerLeft;
  private peers: Map<string, RTCPeerConnection>;

  constructor(
    socket: Socket,
    localStream: MediaStream | null,
    onRemoteStream: OnRemoteStream,
    onPeerLeft: OnPeerLeft
  ) {
    this.socket         = socket;
    this.localStream    = localStream;
    this.onRemoteStream = onRemoteStream;
    this.onPeerLeft     = onPeerLeft;
    this.peers          = new Map();
    this._setupSignaling();
  }

  private _setupSignaling(): void {
    this.socket.on('offer', async ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) => {
      const pc = this._createPeerConnection(from);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.socket.emit('answer', { to: from, answer });
      } catch (err) {
        console.error('[WebRTC] Error handling offer:', err);
      }
    });

    this.socket.on('answer', async ({ from, answer }: { from: string; answer: RTCSessionDescriptionInit }) => {
      const pc = this.peers.get(from);
      if (!pc) return;
      try {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
        }
      } catch (err) {
        console.error('[WebRTC] Error handling answer:', err);
      }
    });

    this.socket.on('ice-candidate', ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = this.peers.get(from);
      if (pc && candidate) {
        pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(err => {
          if (!err.message.includes('closed')) console.warn('[WebRTC] ICE error:', err.message);
        });
      }
    });
  }

  private _createPeerConnection(peerId: string): RTCPeerConnection {
    if (this.peers.has(peerId)) return this.peers.get(peerId)!;

    const pc = new RTCPeerConnection(ICE_SERVERS);

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream!);
      });
    }

    const remoteStream = new MediaStream();
    pc.ontrack = (event) => {
      event.streams[0].getTracks().forEach(track => remoteStream.addTrack(track));
      this.onRemoteStream(peerId, remoteStream);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('ice-candidate', { to: peerId, candidate: event.candidate });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        this.removePeer(peerId);
        this.onPeerLeft(peerId);
      }
    };

    this.peers.set(peerId, pc);
    return pc;
  }

  async callPeer(peerId: string): Promise<void> {
    const pc = this._createPeerConnection(peerId);
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      this.socket.emit('offer', { to: peerId, offer });
    } catch (err) {
      console.error('[WebRTC] Error creating offer:', err);
    }
  }

  updateStream(newStream: MediaStream): void {
    this.localStream = newStream;
    for (const [, pc] of this.peers) {
      const senders = pc.getSenders();
      newStream.getTracks().forEach(track => {
        const sender = senders.find(s => s.track?.kind === track.kind);
        if (sender) {
          sender.replaceTrack(track).catch(err => console.warn('[WebRTC] replaceTrack:', err.message));
        } else {
          pc.addTrack(track, newStream);
        }
      });
    }
  }

  removePeer(peerId: string): void {
    const pc = this.peers.get(peerId);
    if (pc) { pc.close(); this.peers.delete(peerId); }
  }

  // alias
  _removePeer(peerId: string): void { this.removePeer(peerId); }

  destroy(): void {
    for (const [id] of this.peers) this.removePeer(id);
  }
}