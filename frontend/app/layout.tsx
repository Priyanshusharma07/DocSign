import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AuthentiSign MVP - Secure Real Estate E-Signatures',
  description: 'Cryptographically secure, metadata-only electronic signature platform for real estate professionals.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full bg-slate-950 text-slate-100 antialiased">
      <body className={`${inter.className} min-h-full flex flex-col font-sans selection:bg-indigo-500 selection:text-white`}>
        {children}
      </body>
    </html>
  );
}
