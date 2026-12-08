import type { Metadata } from 'next';
import Starfield from './components/starfield';
import './globals.css';

export const metadata: Metadata = {
  title: 'Starfield',
  description: 'Fullscreen animated starfield',
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Starfield />
        <div className="content">{children}</div>
      </body>
    </html>
  );
}
