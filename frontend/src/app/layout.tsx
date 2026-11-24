import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dream Byte Solutions — CRM',
  description: 'Enterprise CRM Management System for Dream Byte Solutions',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface-light text-navy-900 antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
