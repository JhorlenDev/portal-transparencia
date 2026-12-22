import { Suspense } from 'react'
import type { Metadata } from 'next'
import { FormAcessoDashboard } from './form-acesso'

export const metadata: Metadata = {
  title: 'Dashboard de servidores — acesso restrito',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default function AcessoDashboardPage() {
  return (
    <main className="portal-page portal-page--servidores mx-auto flex min-h-[60vh] w-full max-w-sm items-center px-4 py-10">
      <Suspense fallback={null}>
        <FormAcessoDashboard />
      </Suspense>
    </main>
  )
}
