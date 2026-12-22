import Link from 'next/link'
import { BarChart3, Users } from 'lucide-react'

export function ServidoresTabs({ ativo, ano, mes }: { ativo: 'servidores' | 'dashboard'; ano: number; mes: number }) {
  const query = `ano=${ano}&mes=${mes}`
  const abas = [
    { id: 'servidores' as const, label: 'Servidores', href: `/servidores?${query}`, icon: Users },
    { id: 'dashboard' as const, label: 'Dashboard', href: `/servidores/dashboard?${query}`, icon: BarChart3 },
  ]
  return (
    <nav className="mb-4 inline-flex rounded-xl bg-slate-100 p-1" aria-label="Visões dos servidores">
      {abas.map((aba) => <Link key={aba.id} href={aba.href} aria-current={ativo === aba.id ? 'page' : undefined} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${ativo === aba.id ? 'bg-white text-institutional shadow-sm' : 'text-slate-500 hover:text-institutional'}`}><aba.icon className="h-4 w-4" />{aba.label}</Link>)}
    </nav>
  )
}
