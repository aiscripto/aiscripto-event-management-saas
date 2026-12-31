import React, { Suspense } from 'react';
import { AcceptInvitationView } from '@/components/AcceptInvitationView';

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <AcceptInvitationView />
    </Suspense>
  );
}
