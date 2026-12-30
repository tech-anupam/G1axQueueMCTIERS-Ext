import type { Metadata } from 'next';
import '@fontsource-variable/figtree';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';

export const metadata: Metadata = {
  title: 'G1axQueueMCTIERS-Ext',
  description: 'Fast Discord-only MCTiers queue button watcher by tech.anupam (github.com/tech-anupam)',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
