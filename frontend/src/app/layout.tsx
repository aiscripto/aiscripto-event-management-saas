import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/auth/AuthContext';
import { TenantProvider } from '@/tenancy/TenantContext';
import { WorkspaceShell } from '@/components/WorkspaceShell';

export const metadata: Metadata = {
  title: 'Enterprise AI Event & Workflow SaaS',
  description:
    'Enterprise AI-powered Event Management, Advanced Form Builder, Workflow Automation, Payments, CRM, and Business Process SaaS platform.',
  openGraph: {
    title: 'Enterprise AI Event & Workflow SaaS',
    description:
      'Enterprise AI-powered Event Management, Advanced Form Builder, Workflow Automation, Payments, CRM, and Business Process SaaS platform.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased selection:bg-blue-600/15 selection:text-blue-900">
        <AuthProvider>
          <TenantProvider>
            <WorkspaceShell>{children}</WorkspaceShell>
          </TenantProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
