import { Suspense } from 'react';
import RegisterForm from './RegisterForm';

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="h-screen bg-[#0A0E1A]" />}>
      <RegisterForm />
    </Suspense>
  );
}