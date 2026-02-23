import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Wörter — Almanca Flashcard',
  description: 'B1 Almanca kelime kartları',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  )
}
