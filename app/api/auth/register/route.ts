import { NextRequest, NextResponse } from 'next/server';
import { createAuthUser } from '../../../../lib/auth-storage.js';
import { hashPassword, generateToken } from '../../../../lib/auth';

export async function POST(request: NextRequest) {
  try {
    const { name, email, password } = await request.json();

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Saare fields required hain' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'Password 8+ characters ka hona chahiye' }, { status: 400 });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Valid email address dalen' }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);
    const user = await createAuthUser(name, email, passwordHash);

    const token = generateToken({ id: user.id, email: user.email, name: user.name });

    return NextResponse.json({
      token,
      user: { id: user.id, name: user.name, email: user.email },
    }, { status: 201 });

  } catch (err: any) {
    // MongoDB duplicate key error
    if (err.code === 11000) {
      return NextResponse.json({ error: 'Is email se account pehle se exist karta hai' }, { status: 409 });
    }
    console.error('[Register Error]', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}