'use client';

import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { AuthenticatedWorkspace } from '@/components/EventFlowApp';
import { LoginView } from '@/components/LoginView';

export default function HomePage() {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Verifying session...</p>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <LoginView initialMode="login" />;
  }

  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Loading workspace...</div>}>
      <AuthenticatedWorkspace />
    </Suspense>
  );
}
