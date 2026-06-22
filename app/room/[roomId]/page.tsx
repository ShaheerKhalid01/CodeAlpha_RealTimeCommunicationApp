import { Suspense } from 'react';
import RoomClient from './RoomClient';

export default function RoomPage() {
  return (
    <Suspense fallback={<div className="h-screen bg-[#0A0E1A]" />}>
      <RoomClient />
    </Suspense>
  );
}