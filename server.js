import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { Server } from 'socket.io';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import mongoose from 'mongoose';
import { getMongoConnectionUris } from './lib/mongo-uri.js';

// ── MongoDB connection ────────────────────────────────────────
const MONGODB_URI = process.env.MONGODB_URI;
if (MONGODB_URI) {
  (async () => {
    let connected = false;

    for (const uri of getMongoConnectionUris(MONGODB_URI)) {
      try {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect().catch(() => undefined);
        }

        await mongoose.connect(uri, {
          dbName: 'nexmeet',
          serverSelectionTimeoutMS: 10000,
          connectTimeoutMS: 10000,
        });
        console.log('[MongoDB] Connected ✅ — nexmeet database ready');
        connected = true;
        break;
      } catch (err) {
        console.warn('[MongoDB] URI attempt failed:', err?.message);
      }
    }

    if (!connected) {
      console.error('[MongoDB] All connection attempts failed — falling back to file storage');
    }
  })();
}

const dev      = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const PORT     = parseInt(process.env.PORT || '3000', 10);

const app    = next({ dev, hostname, port: PORT });
const handle = app.getRequestHandler();

// ── In-memory state ──────────────────────────────────────────
// participants: roomId => Map<socketId, { socketId, userId, name }>
const rooms = new Map();

// roomMeta: roomId => { hostSocketId, hostName, passwordHash, createdAt }
const roomMeta = new Map();

// waitingRooms: roomId => Map<socketId, { socketId, name, requestedAt }>
const waitingRooms = new Map();

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    try {
      await handle(req, res, parse(req.url, true));
    } catch (err) {
      console.error(err);
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  });

  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET','POST'] },
    transports: ['websocket','polling'],
  });

  // ── Helpers ─────────────────────────────────────────────────
  const getWaitingList = (roomId) =>
    Array.from((waitingRooms.get(roomId) || new Map()).values());

  const isHost = (roomId, socketId) =>
    roomMeta.get(roomId)?.hostSocketId === socketId;

  io.on('connection', (socket) => {

    // ── Check room before joining (password / waiting room logic) ──
    socket.on('check-room', ({ roomId }, callback) => {
      const meta = roomMeta.get(roomId);
      callback({
        exists: !!meta,
        hasPassword: !!meta?.passwordHash,
        hasWaitingRoom: !!meta?.waitingRoomEnabled,
      });
    });

    // ── Create room (sets host + optional password/waiting room) ──
    socket.on('create-room', async ({ roomId, hostName, password, waitingRoomEnabled }, callback) => {
      let passwordHash = null;
      if (password && password.trim()) {
        passwordHash = await bcrypt.hash(password.trim(), 10);
      }
      const hostToken = randomBytes(16).toString('hex');
      roomMeta.set(roomId, {
        hostSocketId: socket.id,
        hostToken,
        hostName,
        passwordHash,
        waitingRoomEnabled: !!waitingRoomEnabled,
        createdAt: Date.now(),
      });

      // Persist room to MongoDB (non-blocking — in-memory is source of truth for live session)
      if (MONGODB_URI) {
        const RoomModel = mongoose.models.Room || mongoose.model('Room', new mongoose.Schema({
          roomId:        { type: String, unique: true },
          hostName:      String,
          hasPassword:   Boolean,
          hasWaitingRoom:Boolean,
          createdAt:     { type: Date, default: Date.now },
          lastActiveAt:  { type: Date, default: Date.now },
        }));
        RoomModel.create({ roomId, hostName, hasPassword: !!passwordHash, hasWaitingRoom: !!waitingRoomEnabled })
          .catch(err => { if (err.code !== 11000) console.error('[MongoDB] Room save:', err.message); });
      }

      callback({ success: true, hostToken });
    });

    // ── Attempt to join (validates password, queues for waiting room) ──
    socket.on('join-room', async ({ roomId, userId, name, password, hostToken }) => {
      let meta = roomMeta.get(roomId);

      // Room doesn't exist yet — first joiner becomes host with no restrictions
      if (!meta) {
        const newHostToken = randomBytes(16).toString('hex');
        roomMeta.set(roomId, {
          hostSocketId: socket.id,
          hostToken: newHostToken,
          hostName: name,
          passwordHash: null,
          waitingRoomEnabled: false,
          createdAt: Date.now(),
        });
        meta = roomMeta.get(roomId);
      }

      // Identify host by persistent token (survives the socket reconnect
      // that happens between CreateRoomModal and RoomGate), falling back
      // to socket.id match for same-session rejoins.
      const amHost = (hostToken && hostToken === meta.hostToken) || meta.hostSocketId === socket.id;
      if (amHost) {
        meta.hostSocketId = socket.id; // re-bind host identity to the new socket
      }

      // ── Password check ──
      if (meta.passwordHash && !amHost) {
        const valid = password ? await bcrypt.compare(password, meta.passwordHash) : false;
        if (!valid) {
          socket.emit('join-rejected', { reason: 'wrong-password' });
          return;
        }
      }

      // ── Waiting room check ──
      if (meta.waitingRoomEnabled && !amHost) {
        if (!waitingRooms.has(roomId)) waitingRooms.set(roomId, new Map());
        waitingRooms.get(roomId).set(socket.id, { socketId: socket.id, name, requestedAt: Date.now() });

        socket.emit('waiting-for-approval');
        io.to(meta.hostSocketId).emit('waiting-room-update', getWaitingList(roomId));
        return;
      }

      // ── Direct join (no waiting room, or is host) ──
      finalizeJoin(socket, roomId, userId, name);
    });

    // ── Host approves a waiting participant ──
    socket.on('admit-participant', ({ roomId, socketId }) => {
      if (!isHost(roomId, socket.id)) return;
      const waiting = waitingRooms.get(roomId);
      const entry = waiting?.get(socketId);
      if (!entry) return;

      waiting.delete(socketId);
      io.to(meta_(roomId).hostSocketId).emit('waiting-room-update', getWaitingList(roomId));
      io.to(socketId).emit('join-approved');
    });

    // ── Host denies a waiting participant ──
    socket.on('deny-participant', ({ roomId, socketId }) => {
      if (!isHost(roomId, socket.id)) return;
      const waiting = waitingRooms.get(roomId);
      const entry = waiting?.get(socketId);
      if (!entry) return;

      waiting.delete(socketId);
      io.to(socket.id).emit('waiting-room-update', getWaitingList(roomId));
      io.to(socketId).emit('join-denied');
    });

    // ── Called by client after receiving 'join-approved' ──
    socket.on('finalize-join', ({ roomId, userId, name }) => {
      finalizeJoin(socket, roomId, userId, name);
    });

    function finalizeJoin(socket, roomId, userId, name) {
      socket.join(roomId);
      if (!rooms.has(roomId)) rooms.set(roomId, new Map());
      rooms.get(roomId).set(socket.id, { socketId: socket.id, userId, name });

      const meta = roomMeta.get(roomId);
      socket.to(roomId).emit('user-joined', { socketId: socket.id, userId, name });
      socket.emit('room-participants', Array.from(rooms.get(roomId).values()));
      socket.emit('join-success', {
        isHost: meta?.hostSocketId === socket.id,
        hostName: meta?.hostName,
      });
    }

    function meta_(roomId) {
      return roomMeta.get(roomId) || {};
    }

    // ── Re-fetch participants (used when MeetingRoom mounts after RoomGate already joined) ──
    socket.on('get-participants', ({ roomId }) => {
      const participants = rooms.get(roomId);
      if (participants) {
        socket.emit('room-participants', Array.from(participants.values()));
      }
    });

    // ── WebRTC Signaling ──
    socket.on('offer',         ({ to, offer })     => io.to(to).emit('offer',         { from: socket.id, offer }));
    socket.on('answer',        ({ to, answer })    => io.to(to).emit('answer',        { from: socket.id, answer }));
    socket.on('ice-candidate', ({ to, candidate }) => io.to(to).emit('ice-candidate', { from: socket.id, candidate }));

    // ── Chat / Reactions / Files ──
    socket.on('message',     ({ roomId, message })     => socket.to(roomId).emit('message', message));
    socket.on('reaction',    ({ roomId, emoji, name }) => socket.to(roomId).emit('reaction', { emoji, name }));
    socket.on('file-shared', ({ roomId, fileInfo })    => socket.to(roomId).emit('file-shared', fileInfo));

    // ── Media state ──
    socket.on('media-state', ({ roomId, isMuted, isCamOff }) =>
      socket.to(roomId).emit('media-state', { socketId: socket.id, isMuted, isCamOff }));
    socket.on('screen-share-start', ({ roomId }) => socket.to(roomId).emit('screen-share-start', { socketId: socket.id }));
    socket.on('screen-share-end',   ({ roomId }) => socket.to(roomId).emit('screen-share-end',   { socketId: socket.id }));

    // ── Whiteboard ──
    socket.on('whiteboard-draw',  ({ roomId, data }) => socket.to(roomId).emit('whiteboard-draw', data));
    socket.on('whiteboard-clear', ({ roomId })       => socket.to(roomId).emit('whiteboard-clear'));

    // ── Disconnect cleanup ──
    socket.on('disconnecting', () => {
      // Remove from active participants
      for (const [roomId, participants] of rooms.entries()) {
        if (participants.has(socket.id)) {
          const user = participants.get(socket.id);
          participants.delete(socket.id);
          socket.to(roomId).emit('user-left', { socketId: socket.id, name: user.name });
          if (participants.size === 0) {
            rooms.delete(roomId);
            roomMeta.delete(roomId);
            waitingRooms.delete(roomId);
          }
        }
      }
      // Remove from any waiting rooms
      for (const [roomId, waiting] of waitingRooms.entries()) {
        if (waiting.has(socket.id)) {
          waiting.delete(socket.id);
          const meta = roomMeta.get(roomId);
          if (meta) io.to(meta.hostSocketId).emit('waiting-room-update', getWaitingList(roomId));
        }
      }
    });
  });

  httpServer
    .once('error', err => { console.error(err); process.exit(1); })
    .listen(PORT, hostname, () => {
      console.log(`\n🚀 NexMeet ready → http://${hostname}:${PORT}`);
      console.log(`   Mode: ${dev ? 'development' : 'production'}\n`);
    });
});