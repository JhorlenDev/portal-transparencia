"use client"

import Link from "next/link"
import { ArrowDown, ArrowUp, ArrowUpDown, BadgeCheck, Banknote, BriefcaseBusiness, Building2, CalendarDays, CircleDollarSign, MapPin, SearchX, UserRound, Users, WalletCards } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { PaginationControls } from "@/components/portal/pagination-controls"
import { ExecutionIndicators } from "@/components/portal/execution-indicators"
import type { PaginationMeta, ServidoresDashboard } from "@/lib/site-data"
import { vinculoServidor } from "@/lib/servidores/vinculo"

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2
  }).format(value)
}

interface Attachment {
  id: string
  nomeArquivo: string
  urlArquivo: string
  tamanho: number | null
  tipoMime: string | null
}

interface ServidorWithAnexos {
  id: string
  nome: string
  matricula: string | null
  cargo: string | null
  funcao: string | null
  lotacao: string | null
  orgaoNome?: string | null
  vinculo: string | null
  remuneracaoBruta: number | null
  remuneracaoLiquida: number | null
  anoReferencia: number | null
  mesReferencia?: number | null
  anexos?: Attachment[]
}

interface ServidoresContentProps {
  servidores: ServidorWithAnexos[]
  dashboard: ServidoresDashboard
  currentYear: number | null
  currentMonth: number
  competenciaMaisRecente?: boolean
  pagination?: PaginationMeta
}

const NOMES_MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]

export function ServidoresContent({ servidores, dashboard, currentYear, currentMonth, competenciaMaisRecente, pagination }: ServidoresContentProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const indicadores = [
    { label: 'Servidores', value: dashboard.total.toLocaleString('pt-BR'), percentage: 100, percentageLabel: 'registros', color: '#5B5FC7', softColor: '#F0F0FC', icon: <Users className="h-4 w-4" /> },
    { label: 'Folha bruta', value: formatCurrency(dashboard.totalRemuneracao), percentage: 100, percentageLabel: 'proventos', color: '#1677B8', softColor: '#EAF5FB', icon: <Banknote className="h-4 w-4" /> },
    { label: 'Folha líquida', value: formatCurrency(dashboard.totalLiquido), percentage: dashboard.totalRemuneracao ? dashboard.totalLiquido / dashboard.totalRemuneracao * 100 : 0, percentageLabel: 'após descontos', color: '#16845D', softColor: '#E8F6F0', icon: <WalletCards className="h-4 w-4" /> },
    { label: 'Referência', value: `${NOMES_MESES[currentMonth - 1]} de ${currentYear || '—'}`, percentage: 100, percentageLabel: 'competência', color: '#A87512', softColor: '#FFF6DE', icon: <CalendarDays className="h-4 w-4" /> },
  ]
  const busca = searchParams.get('q')?.trim() || ''
  const total = pagination?.total ?? servidores.length
  const ordenarPor = (campo: string) => {
    const params = new URLSearchParams(searchParams.toString())
    const mesmaColuna = params.get('ordenar') === campo
    params.set('ordenar', campo)
    params.set('ordem', mesmaColuna && params.get('ordem') !== 'asc' ? 'asc' : 'desc')
    params.delete('page')
    return `${pathname}?${params.toString()}`
  }
  const iconeOrdem = (campo: string) => searchParams.get('ordenar') !== campo
    ? <ArrowUpDown className="h-3.5 w-3.5 opacity-45" aria-hidden="true" />
    : searchParams.get('ordem') === 'asc'
      ? <ArrowUp className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
      : <ArrowDown className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
  const titulo = (rotulo: string, campo: string, Icone: typeof Users) => (
    <Link href={ordenarPor(campo)} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded px-1 py-1 transition hover:bg-white/10 hover:text-white" title={`Ordenar por ${rotulo}`}>
      <Icone className="h-3.5 w-3.5 text-gold" aria-hidden="true" />{rotulo}{iconeOrdem(campo)}
    </Link>
  )
  return (
    <>
      <ExecutionIndicators title="Panorama dos servidores" subtitle={`Quadro e remuneração · ${NOMES_MESES[currentMonth - 1]} de ${currentYear}`} items={indicadores} collapsible />

      {competenciaMaisRecente && <div className="mb-4 flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-900"><CalendarDays className="h-4 w-4 shrink-0 text-digital" /><span>Exibindo a folha mais recente publicada: <strong>{NOMES_MESES[currentMonth - 1]} de {currentYear}</strong>. A competência atual ainda não foi disponibilizada.</span></div>}

      <div className="portal-listing-heading server-listing-heading mb-2 flex items-center justify-between gap-3" aria-live="polite">
        <div className="min-w-0">
          <h2 className="truncate text-[13px] font-extrabold text-institutional sm:text-sm">
            {total.toLocaleString('pt-BR')} {total === 1 ? 'servidor encontrado' : 'servidores encontrados'}
            {busca && <span className="font-semibold text-text-secondary"> para “<span className="text-institutional">{busca}</span>”</span>}
          </h2>
          <p className="text-[11px] text-text-secondary">Folha de {NOMES_MESES[currentMonth - 1]} de {currentYear}{pagination && pagination.totalPages > 1 ? ` · página ${pagination.page} de ${pagination.totalPages}` : ''}</p>
        </div>
      </div>

      <div className="grid min-w-0 gap-1.5 md:hidden">
        {servidores.length > 0 ? servidores.map((servidor) => {
          const vinculo = vinculoServidor(servidor.vinculo)
          return (
            <Link key={servidor.id} href={`/servidores/${servidor.id}`} className="block min-w-0 overflow-hidden rounded-xl border border-slate-100 bg-white px-3 py-2 shadow-[0_2px_10px_rgba(18,52,91,0.05)] transition active:scale-[0.995] active:bg-slate-50">
              <div className="flex min-w-0 items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[13px] font-bold leading-[18px] text-institutional">{servidor.nome}</h3>
                  <p className="truncate text-[11px] leading-4 text-slate-600">{servidor.cargo || 'Cargo não informado'}</p>
                </div>
                <span title={vinculo.original} className={`mt-0.5 shrink-0 rounded-full border px-1.5 py-px text-[10px] font-semibold leading-4 ${vinculo.cor}`}>{vinculo.label}</span>
              </div>
              <div className="mt-1 flex min-w-0 items-end justify-between gap-3">
                <div className="min-w-0 flex-1 text-[10.5px] leading-4 text-slate-500">
                  <p className="flex min-w-0 items-center gap-1"><MapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" /><span className="truncate">{servidor.lotacao || 'Lotação não informada'}</span></p>
                  <p className="truncate text-slate-400">Matrícula {servidor.matricula || '—'}</p>
                </div>
                <div className="shrink-0 text-right leading-4 tabular-nums">
                  <p className="text-[10.5px] text-slate-500">Bruta {formatCurrency(servidor.remuneracaoBruta || 0)}</p>
                  <p className="text-[12px] font-bold text-emerald-700"><span className="sr-only">Líquida </span>{formatCurrency(servidor.remuneracaoLiquida || 0)}</p>
                </div>
              </div>
            </Link>
          )
        }) : <SemResultados busca={busca} />}
      </div>

      <Card className="hidden overflow-hidden rounded-2xl border-0 shadow-[0_8px_26px_rgba(18,52,91,0.08)] md:block">
        <CardContent className="p-0 min-w-0">
          <div className="portal-listing-scroll overflow-x-auto">
            <table className="portal-data-table compact-public-table w-full min-w-[1120px] table-fixed">
            <thead className="border-b border-institutional bg-institutional text-white">
              <tr>
                <th className="w-[21%] px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide">{titulo('Servidor', 'nome', UserRound)}</th>
                <th className="w-[23%] px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide">{titulo('Cargo / função', 'cargo', BriefcaseBusiness)}</th>
                <th className="w-[16%] px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide">{titulo('Lotação', 'lotacao', MapPin)}</th>
                <th className="w-[12%] px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide">{titulo('Vínculo', 'vinculo', BadgeCheck)}</th>
                <th className="w-[9%] px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide">{titulo('Referência', 'mesReferencia', CalendarDays)}</th>
                <th className="w-[10%] px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide">{titulo('Bruta', 'remuneracaoBruta', CircleDollarSign)}</th>
                <th className="w-[10%] px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide">{titulo('Líquida', 'remuneracaoLiquida', WalletCards)}</th>
              </tr>
            </thead>
            <tbody>
              {servidores.length > 0 ? servidores.map((servidor) => {
                const vinculo = vinculoServidor(servidor.vinculo)
                return (
                <tr key={servidor.id} id={`record-${servidor.id}`} role="link" tabIndex={0} onClick={(evento) => { if (!(evento.target as HTMLElement).closest("a,button")) router.push(`/servidores/${servidor.id}`) }} onKeyDown={(evento) => { if (evento.key === "Enter" || evento.key === " ") router.push(`/servidores/${servidor.id}`) }} className="cursor-pointer border-b border-slate-200 transition-colors hover:bg-indigo-50/50 target:border-yellow-400 target:bg-yellow-100 focus:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500">
                  <td className="px-4 py-2.5">
                    <Link href={`/servidores/${servidor.id}`} className="block truncate font-semibold text-institutional hover:text-digital hover:underline" title={servidor.nome}>{servidor.nome}</Link>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">Matrícula {servidor.matricula || '—'}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="truncate text-sm font-medium text-slate-700" title={servidor.cargo || undefined}>{servidor.cargo || '—'}</p>
                    {servidor.funcao && <p className="truncate text-xs text-slate-500" title={servidor.funcao}>{servidor.funcao}</p>}
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="truncate text-sm text-slate-600" title={servidor.lotacao || undefined}>{servidor.lotacao || '—'}</p>
                    {servidor.orgaoNome && <p className="flex min-w-0 items-center gap-1 text-[11px] text-slate-400" title={servidor.orgaoNome}><Building2 className="h-3 w-3 shrink-0" aria-hidden="true" /><span className="truncate">{servidor.orgaoNome}</span></p>}
                  </td>
                  <td className="px-4 py-2.5">
                    <span title={vinculo.original} className={`inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${vinculo.cor}`}>
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
                      <span className="truncate">{vinculo.label}</span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-sm font-semibold text-slate-600">
                    <span className="rounded-md bg-slate-100 px-2 py-1">{servidor.mesReferencia ? `${String(servidor.mesReferencia).padStart(2, '0')}/${servidor.anoReferencia || currentYear}` : servidor.anoReferencia || currentYear}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-slate-700">
                    {formatCurrency(servidor.remuneracaoBruta || 0)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                    {formatCurrency(servidor.remuneracaoLiquida || 0)}
                  </td>
                </tr>
              )}) : (
                <tr>
                  <td colSpan={7} className="p-0"><SemResultados busca={busca} /></td>
                </tr>
              )}
            </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {pagination && <PaginationControls pagination={pagination} />}
    </>
  )
}

function SemResultados({ busca }: { busca: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl bg-white px-4 py-8 text-center">
      <SearchX className="h-7 w-7 text-slate-300" aria-hidden="true" />
      <p className="text-sm font-semibold text-institutional">{busca ? `Nenhum servidor encontrado para “${busca}”` : 'Nenhum servidor encontrado'}</p>
      <p className="max-w-sm text-xs text-text-secondary">Confira a grafia, use menos palavras ou remova algum filtro. A busca considera nome, matrícula, cargo, lotação, secretaria e vínculo.</p>
    </div>
  )
}

export type { ServidorWithAnexos }
