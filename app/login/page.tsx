import { Suspense } from 'react';
import LoginForm from './LoginForm';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-screen bg-[#0A0E1A]" />}>
      <LoginForm />
    </Suspense>
  );
}