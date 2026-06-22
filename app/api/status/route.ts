import { NextResponse } from 'next/server';
import { getMongoStatus } from '@/lib/auth-storage';

export async function GET() {
  const mongoStatus = getMongoStatus();
  
  return NextResponse.json({
    status: 'ok',
    database: {
      mongoAvailable: !mongoStatus.mongoUnavailable,
      storageMode: mongoStatus.mongoUnavailable ? 'file' : 'mongodb',
      message: mongoStatus.mongoUnavailable 
        ? 'Using file-based storage (.nexmeet-data/auth-users.json)' 
        : 'Using MongoDB Atlas'
    }
  });
}
