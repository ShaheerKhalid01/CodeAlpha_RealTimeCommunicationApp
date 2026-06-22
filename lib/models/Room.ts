import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IRoom extends Document {
  roomId: string;
  hostName: string;
  hasPassword: boolean;
  hasWaitingRoom: boolean;
  participantCount: number;
  createdAt: Date;
  lastActiveAt: Date;
}

const RoomSchema = new Schema<IRoom>({
  roomId:           { type: String, required: true, unique: true },
  hostName:         { type: String, required: true },
  hasPassword:      { type: Boolean, default: false },
  hasWaitingRoom:   { type: Boolean, default: false },
  participantCount: { type: Number, default: 0 },
  createdAt:        { type: Date, default: Date.now },
  lastActiveAt:     { type: Date, default: Date.now },
});

const Room: Model<IRoom> = mongoose.models.Room || mongoose.model<IRoom>('Room', RoomSchema);
export default Room;