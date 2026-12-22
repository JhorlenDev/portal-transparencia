import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { acessoDashboardLiberado } from '@/lib/admin-session'
import { BarChart3, CalendarDays, X } from 'lucide-react'
import { Breadcrumbs } from '@/components/portal/breadcrumbs'
import { CompactPageTitle } from '@/components/portal/compact-page-title'
import { FilterBar } from '@/components/portal/filter-bar'
import { getServidoresCompetencias, getServidoresDashboard, getServidoresOpcoesFiltros, getServidoresRankingDetalhes, type TipoRankingServidor } from '@/lib/site-data'
import { ServidoresTabs } from '../servidores-tabs'
import { DashboardServidores } from './dashboard-client'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Dashboard de Servidores', description: 'Indicadores da folha de pagamento dos servidores municipais de Tefé.' }

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
interface Params { q?: string; ano?: string; mes?: string; vinculo?: string; lotacao?: string; orgao?: string; cargo?: string; detalhe?: string; titulo?: string; valor?: string; limiteModal?: string }

const TIPOS_DETALHE = new Set<TipoRankingServidor>(['remuneracao', 'gratificacao', 'orgao', 'lotacao', 'cargo', 'vinculo'])
const moeda = (valor: number | null | undefined) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0)

function referenciaAtual() {
  const partes = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Manaus', year: 'numeric', month: 'numeric' }).formatToParts(new Date())
  return { ano: Number(partes.find((p) => p.type === 'year')?.value), mes: Number(partes.find((p) => p.type === 'month')?.value) }
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Params> }) {
  // O proxy ja barra sem a senha; a checagem aqui garante o bloqueio mesmo se o matcher mudar.
  if (!(await acessoDashboardLiberado(await cookies()))) redirect('/servidores/dashboard/acesso')
  const [params, competencias] = await Promise.all([searchParams, getServidoresCompetencias()])
  const atual = referenciaAtual()
  const anoSolicitado = Number(params.ano || atual.ano)
  const padrao = competencias.find((item) => item.anoReferencia === anoSolicitado) ?? competencias[0]
  const ano = params.ano ? anoSolicitado : (padrao?.anoReferencia ?? atual.ano)
  const mes = params.mes ? Number(params.mes) : (padrao?.mesReferencia ?? atual.mes)
  const tipoDetalhe = params.detalhe && TIPOS_DETALHE.has(params.detalhe as TipoRankingServidor) ? params.detalhe as TipoRankingServidor : null
  const limiteModal = Math.min(Math.max(Number(params.limiteModal) || 10, 10), 1_000_000)
  const filtros = { anoReferencia: ano, mesReferencia: mes, search: params.q, vinculo: params.vinculo, orgao: params.orgao, cargo: params.cargo, lotacao: params.lotacao }
  const [dados, opcoes, detalhes] = await Promise.all([
    getServidoresDashboard(filtros),
    getServidoresOpcoesFiltros(ano, mes),
    tipoDetalhe ? getServidoresRankingDetalhes(filtros, tipoDetalhe, params.valor, limiteModal, 1_000_000) : null,
  ])
  const years = [...new Set([atual.ano, ...competencias.map((item) => item.anoReferencia).filter((item): item is number => item !== null)])].sort((a, b) => b - a)
  const usandoMaisRecente = !params.mes && (ano !== atual.ano || mes !== atual.mes)
  const fecharParams = new URLSearchParams()
  for (const [chave, valor] of Object.entries(params)) if (valor && !['detalhe', 'titulo', 'valor', 'limiteModal'].includes(chave)) fecharParams.set(chave, valor)
  const fecharHref = `/servidores/dashboard${fecharParams.size ? `?${fecharParams}` : ''}`
  const modalParams = new URLSearchParams()
  for (const [chave, valor] of Object.entries(params)) if (valor) modalParams.set(chave, valor)
  const modalRetornoHref = `/servidores/dashboard${modalParams.size ? `?${modalParams}` : ''}`
  const maisParams = new URLSearchParams(modalParams)
  maisParams.set('limiteModal', String(Math.min(limiteModal + 10, detalhes?.total || limiteModal + 10)))
  const verMaisHref = `/servidores/dashboard?${maisParams}`

  return <div className="portal-page portal-page--servidores container mx-auto px-3 py-5 sm:px-4 sm:py-8">
    <Breadcrumbs items={[{ label: 'Início', href: '/' }, { label: 'Servidores', href: `/servidores?ano=${ano}&mes=${mes}` }, { label: 'Dashboard' }]} />
    <ServidoresTabs ativo="dashboard" ano={ano} mes={mes} />
    <FilterBar page="servidores" years={years} statuses={opcoes.vinculos.map(({ value, label }) => ({ value, label }))} statusLabel="Vínculo" extras={[
      { param: 'mes', label: 'Mês', defaultValue: String(mes), options: MESES.map((label, indice) => ({ value: String(indice + 1), label })) },
      { param: 'orgao', label: 'Secretaria', options: opcoes.orgaos.map((valor) => ({ value: valor, label: valor })) },
      { param: 'cargo', label: 'Pesquisar cargo', placeholder: 'Digite o cargo...', searchable: true, options: opcoes.cargos.map((valor) => ({ value: valor, label: valor })) },
      { param: 'lotacao', label: 'Lotação', options: opcoes.lotacoes.map((valor) => ({ value: valor, label: valor })) },
    ]} leading={<CompactPageTitle icon={<BarChart3 className="h-5 w-5" />} title="Dashboard" description="Análise da folha municipal" />} searchPlaceholder="Filtrar servidor, cargo ou lotação..." />
    {usandoMaisRecente && <div className="mb-4 flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-900"><CalendarDays className="h-4 w-4 shrink-0 text-digital" />Exibindo a competência mais recente publicada: <strong>{MESES[mes - 1]} de {ano}</strong>.</div>}
    {dados.total > 0 ? <DashboardServidores dados={dados} /> : <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm">Não há dados para os filtros selecionados.</div>}
    {detalhes && tipoDetalhe && <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/50 p-3 sm:p-5" role="dialog" aria-modal="true" aria-labelledby="dashboard-modal-title">
      <section className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100dvh-2.5rem)]">
        <header className="shrink-0 border-b border-slate-100 px-4 py-4 pr-14 sm:px-6">
          <h2 id="dashboard-modal-title" className="text-base font-extrabold text-institutional sm:text-lg">{params.titulo || 'Detalhamento dos servidores'}</h2>
          <p className="mt-1 text-xs text-slate-500">{detalhes.total.toLocaleString('pt-BR')} registro(s) · exibindo {detalhes.exibidos}</p>
          <Link href={fecharHref} scroll={false} aria-label="Fechar modal" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-red-600 transition hover:bg-red-50 hover:text-red-800"><X className="h-5 w-5" /></Link>
        </header>
        <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto overscroll-contain px-3 sm:px-5">
          {detalhes.servidores.map((servidor, indice) => <Link key={servidor.id} href={`/servidores/${servidor.id}?retorno=${encodeURIComponent(modalRetornoHref)}`} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2 py-2.5 transition hover:bg-blue-50/40 sm:py-3">
            <span className="min-w-0"><strong className="block truncate text-[11px] text-institutional sm:text-xs"><span className="mr-1 text-slate-400">{indice + 1}.</span>{servidor.nome}</strong><span className="mt-0.5 block truncate text-[9px] leading-3.5 text-slate-500 sm:text-[10px]">{servidor.cargo} · {servidor.vinculo}</span><span className="block truncate text-[9px] leading-3.5 text-slate-400 sm:text-[10px]">{servidor.orgaoNome || 'Órgão não informado'} · {servidor.lotacao || 'Lotação não informada'}</span></span>
            <span className="self-center text-right"><strong className="block whitespace-nowrap text-[10px] text-emerald-700 sm:text-xs">{moeda(tipoDetalhe === 'gratificacao' ? servidor.gratificacoes : servidor.remuneracaoBruta)}</strong><span className="block whitespace-nowrap text-[8px] text-slate-400 sm:text-[9px]">Líquida {moeda(servidor.remuneracaoLiquida)}</span></span>
          </Link>)}
          {detalhes.exibidos < detalhes.total && <div className="sticky bottom-0 bg-white/95 py-3 text-center backdrop-blur"><Link href={verMaisHref} scroll={false} className="inline-flex h-9 items-center rounded-lg bg-digital px-4 text-xs font-bold text-white shadow-sm transition hover:bg-institutional">Ver mais 10</Link></div>}
        </div>
      </section>
    </div>}
  </div>
}
