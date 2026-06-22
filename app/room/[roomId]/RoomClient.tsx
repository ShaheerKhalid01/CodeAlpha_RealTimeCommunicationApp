'use client';
import { useParams, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../lib/auth-context';
import ProtectedRoute from '../../../components/ProtectedRoute';
import RoomGate from '../../../components/RoomGate';

export default function RoomClient() {
  const params       = useParams();
  const searchParams = useSearchParams();
  const { user }     = useAuth();
  const roomId        = params.roomId as string;

  // Logged-in user ka naam use karo, ya guest ka URL param naam
  const userName = user?.name || searchParams.get('name') || 'Anonymous';

  return (
    <ProtectedRoute>
      <RoomGate roomId={roomId} userName={userName} />
    </ProtectedRoute>
  );
}