'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

const DESTINO_PADRAO = '/servidores/dashboard'

export function FormAcessoDashboard() {
  const router = useRouter()
  const params = useSearchParams()
  // So volta para dentro do dashboard (evita redirecionamento aberto).
  const retornoPedido = params.get('retorno') || ''
  const retorno = retornoPedido.startsWith(DESTINO_PADRAO) && !retornoPedido.startsWith(`${DESTINO_PADRAO}/acesso`)
    ? retornoPedido
    : DESTINO_PADRAO

  const [senha, setSenha] = useState('')
  const [visivel, setVisivel] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      const resposta = await fetch('/api/acesso-dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senha }),
      })
      if (!resposta.ok) {
        const corpo = (await resposta.json().catch(() => ({}))) as { error?: string }
        setErro(corpo.error ?? 'Não foi possível entrar.')
        return
      }
      router.replace(retorno)
      router.refresh()
    } catch {
      setErro('Falha de rede ao tentar entrar.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="w-full rounded-2xl bg-white p-6 shadow-[0_8px_28px_rgba(18,52,91,0.08)]">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-digital" aria-hidden="true">
          <LockKeyhole className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-base font-extrabold text-institutional">Dashboard de servidores</h1>
          <p className="text-xs text-text-secondary">Acesso restrito. Informe a senha para continuar.</p>
        </div>
      </div>

      <form onSubmit={entrar} className="space-y-3">
        <label htmlFor="senha-dashboard" className="block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">Senha</label>
        <div className="relative">
          <Input
            id="senha-dashboard"
            type={visivel ? 'text' : 'password'}
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className="h-10 pr-10"
            required
            autoFocus
          />
          <button
            type="button"
            onClick={() => setVisivel((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 hover:text-institutional"
            aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
          >
            {visivel ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {erro && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{erro}</p>}

        <Button type="submit" className="h-10 w-full" disabled={enviando || senha.length === 0}>
          {enviando ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Entrando...</> : 'Entrar'}
        </Button>
      </form>

      <Link href="/servidores" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-institutional">
        <ArrowLeft className="h-3.5 w-3.5" />Voltar para a lista de servidores
      </Link>
    </div>
  )
}
