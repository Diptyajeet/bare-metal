import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { BRAND } from '@bm/shared';
import { locale } from '@/i18n';
import './globals.css';

const archivo = localFont({ src: '../fonts/archivo.woff2', variable: '--font-archivo', weight: '100 900', display: 'swap', declarations: [{ prop: 'font-stretch', value: '62% 125%' }] });

export const metadata: Metadata = {
  title: { default: BRAND, template: `%s | ${BRAND}` },
  description: 'Open a performance car part by part and see how each piece works. An independent educational project.',
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: '#0c0c0d', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={locale} className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}
