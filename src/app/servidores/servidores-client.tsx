"use client"

import React from "react"
import Link from "next/link"
import { ArrowDown, ArrowUp, ArrowUpDown, BadgeCheck, Banknote, BriefcaseBusiness, CalendarDays, CircleDollarSign, MapPin, UserRound, Users, WalletCards } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { PaginationControls } from "@/components/portal/pagination-controls"
import { ExecutionIndicators } from "@/components/portal/execution-indicators"
import type { PaginationMeta } from "@/lib/site-data"

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2
  }).format(value)
}

function vinculoServidor(valor: string | null) {
  const original = valor?.trim() || 'Não informado'
  const normalizado = original.toLocaleLowerCase('pt-BR')
  if (/prazo determ|tempor|contrat/.test(normalizado)) return { label: 'Temporário', cor: 'border-amber-200 bg-amber-50 text-amber-800' }
  if (/comission/.test(normalizado)) return { label: 'Comissionado', cor: 'border-violet-200 bg-violet-50 text-violet-700' }
  if (/efetiv|estatut|\brju\b/.test(normalizado)) return { label: 'Efetivo', cor: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
  if (/aposent/.test(normalizado)) return { label: 'Aposentado', cor: 'border-slate-200 bg-slate-100 text-slate-700' }
  if (/pension/.test(normalizado)) return { label: 'Pensionista', cor: 'border-rose-200 bg-rose-50 text-rose-700' }
  return { label: original, cor: 'border-blue-200 bg-blue-50 text-blue-700' }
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
  vinculo: string | null
  remuneracaoBruta: number | null
  remuneracaoLiquida: number | null
  anoReferencia: number | null
  mesReferencia?: number | null
  anexos?: Attachment[]
}

interface Stats {
  total: number
  totalRemuneracao: number
}

interface ServidoresContentProps {
  servidores: ServidorWithAnexos[]
  stats: Stats
  currentYear: number | null
  pagination?: PaginationMeta
}

export function ServidoresContent({ servidores, stats, currentYear, pagination }: ServidoresContentProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const indicadores = [
    { label: 'Servidores', value: stats.total.toLocaleString('pt-BR'), percentage: 100, percentageLabel: 'registros', color: '#5B5FC7', softColor: '#F0F0FC', icon: <Users className="h-4 w-4" /> },
    { label: 'Folha bruta', value: formatCurrency(stats.totalRemuneracao), percentage: 100, percentageLabel: 'no período', color: '#16845D', softColor: '#E8F6F0', icon: <Banknote className="h-4 w-4" /> },
    { label: 'Referência', value: String(currentYear || '—'), percentage: 100, percentageLabel: 'exercício', color: '#1677B8', softColor: '#EAF5FB', icon: <CalendarDays className="h-4 w-4" /> },
  ]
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
      <ExecutionIndicators title="Panorama dos servidores" subtitle="Quadro e remuneração municipal" items={indicadores} />

      <div className="portal-listing-heading mb-3"><h2 className="text-lg font-bold text-institutional">Servidores encontrados</h2><p className="text-sm text-text-secondary">Quadro de pessoal no período selecionado.</p></div>

      <Card className="overflow-x-auto">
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
                <th className="w-[10%] px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide">{titulo('Bruta', 'remuneracaoBruta', CircleDollarSign)}</th>
                <th className="w-[10%] px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide">{titulo('Líquida', 'remuneracaoLiquida', WalletCards)}</th>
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
                  <td className="px-4 py-2.5"><p className="truncate text-sm text-slate-600" title={servidor.lotacao || undefined}>{servidor.lotacao || '—'}</p></td>
                  <td className="px-4 py-2.5">
                    <span title={servidor.vinculo || undefined} className={`inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${vinculo.cor}`}>
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
                      <span className="truncate">{vinculo.label}</span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-sm font-semibold text-slate-600">
                    <span className="rounded-md bg-slate-100 px-2 py-1">{servidor.mesReferencia ? `${String(servidor.mesReferencia).padStart(2, '0')}/${servidor.anoReferencia || currentYear}` : servidor.anoReferencia || currentYear}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-left font-semibold text-slate-700">
                    {formatCurrency(servidor.remuneracaoBruta || 0)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-left font-bold text-emerald-700">
                    {formatCurrency(servidor.remuneracaoLiquida || 0)}
                  </td>
                </tr>
              )}) : (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-600">
                    Nenhum servidor encontrado para {currentYear}
                  </td>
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

export type { ServidorWithAnexos, Stats }
