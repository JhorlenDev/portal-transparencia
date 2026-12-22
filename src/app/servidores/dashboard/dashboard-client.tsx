"use client"

import { useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowUp, ArrowUpRight, Award, Banknote, BarChart3, BriefcaseBusiness, Building2, LayoutGrid, Layers, MapPin, PieChart, TrendingUp, Users, WalletCards } from 'lucide-react'
import { PainelRecolhivel } from '@/components/ui/painel-recolhivel'
import type { ServidoresDashboard, TipoRankingServidor } from '@/lib/site-data'

const moeda = (valor: number | null | undefined) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0)

interface RankingAberto { tipo: TipoRankingServidor; titulo: string; valor?: string }

function CardResumo({ titulo, valor, detalhe, icone: Icone, cor, href }: { titulo: string; valor: string; detalhe: string; icone: typeof Users; cor: string; href: string }) {
  return <Link href={href} scroll={false} className="group flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-100 bg-white p-2.5 text-left transition hover:border-slate-200 hover:bg-slate-50/60"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${cor}12`, color: cor }}><Icone className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">{titulo}</span><strong className="mt-0.5 block whitespace-nowrap text-xs text-institutional sm:text-base">{valor}</strong><span className="block truncate text-[10px] text-slate-400">{detalhe}</span><span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-bold text-digital">Ver detalhes <ArrowUpRight className="h-3 w-3" /></span></span></Link>
}

function GrupoBarras({ titulo, itens, tipo, cor, hrefDetalhe }: { titulo: string; itens: Array<{ nome: string; total: number; servidores: number }>; tipo: TipoRankingServidor; cor: string; hrefDetalhe: (item: RankingAberto) => string }) {
  const maior = Math.max(...itens.map((item) => item.total), 1)
  if (!itens.length) return <Vazio />
  return <div className="space-y-0.5">{itens.slice(0, 7).map((item) => <Link scroll={false} href={hrefDetalhe({ tipo, titulo: `${titulo} · ${item.nome}`, valor: item.nome })} key={item.nome} className="group block w-full cursor-pointer rounded-lg px-2 py-1.5 text-left transition hover:bg-slate-50"><span className="flex items-start justify-between gap-3"><span className="line-clamp-2 min-w-0 break-words text-[11px] font-semibold leading-4 text-slate-700">{item.nome}</span><strong className="shrink-0 text-[11px] tabular-nums text-institutional">{moeda(item.total)}</strong></span><span className="mt-1 flex items-center gap-2"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, item.total / maior * 100)}%`, backgroundColor: cor }} /></span><span className="w-[5.5rem] text-right text-[10px] text-slate-500">{item.servidores.toLocaleString('pt-BR')} pessoas</span><ArrowUpRight className="h-3 w-3 shrink-0 text-digital opacity-40 transition group-hover:opacity-100" aria-label="Ver detalhes" /></span></Link>)}</div>
}

function RankingPessoas({ titulo, tipo, itens, cor, hrefDetalhe, hrefServidor }: { titulo: string; tipo: TipoRankingServidor; itens: ServidoresDashboard['maioresRemuneracoes']; cor: string; hrefDetalhe: (item: RankingAberto) => string; hrefServidor: (id: string) => string }) {
  if (!itens.length) return <Vazio />
  return <div><div className="divide-y divide-slate-100">{itens.slice(0, 7).map((item, indice) => <Link key={item.id} href={hrefServidor(item.id)} className="flex items-center gap-2 rounded-md px-1 py-2 transition hover:bg-slate-50"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">{indice + 1}</span><span className="min-w-0 flex-1"><strong className="block truncate text-[11.5px] font-semibold text-slate-700">{item.nome}</strong><span className="block truncate text-[10px] text-slate-400">{item.cargo}</span></span><strong className="shrink-0 text-[11.5px] tabular-nums" style={{ color: cor }}>{moeda(item.valor)}</strong></Link>)}</div><div className="mt-1 text-right"><Link scroll={false} href={hrefDetalhe({ tipo, titulo })} className="inline-flex items-center gap-0.5 text-[11px] font-bold text-digital hover:underline">Ver mais <ArrowUpRight className="h-3 w-3" /></Link></div></div>
}

function RankingAumentos({ itens, hrefServidor }: { itens: ServidoresDashboard['maioresAumentos']; hrefServidor: (id: string) => string }) {
  return itens.length ? <div className="divide-y divide-slate-100">{itens.map((item, indice) => <Link key={item.id} href={hrefServidor(item.id)} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-1 py-2 transition hover:bg-slate-50"><span className="text-[10px] font-bold text-slate-400">{indice + 1}</span><span className="min-w-0"><strong className="block truncate text-[11.5px] font-semibold text-slate-700">{item.nome}</strong><span className="block truncate text-[10px] text-slate-400">{item.referenciaAnterior}: {moeda(item.valorAnterior)} → {item.referenciaAtual}: {moeda(item.valorAtual)}</span></span><strong className="whitespace-nowrap text-[11.5px] tabular-nums text-emerald-700">+ {moeda(item.valor)}</strong></Link>)}</div> : <Vazio texto="Sem competência anterior para comparação." />
}

function FaixasSalariais({ itens }: { itens: ServidoresDashboard['faixasSalariais'] }) {
  if (!itens.length) return <Vazio />
  const maior = Math.max(...itens.map((item) => item.servidores), 1)
  return <div className="space-y-1.5">{itens.map((item) => <div key={item.nome} className="grid grid-cols-[minmax(0,7.5rem)_1fr_auto] items-center gap-2 text-[11px] sm:grid-cols-[minmax(0,10rem)_1fr_auto]"><span className="truncate font-semibold text-slate-700" title={item.nome}>{item.nome}</span><span className="h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#5B5FC7]" style={{ width: `${Math.max(2, item.servidores / maior * 100)}%` }} /></span><span className="w-[6.5rem] text-right tabular-nums text-slate-500"><strong className="text-institutional">{item.servidores.toLocaleString('pt-BR')}</strong> · {item.percentual.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span></div>)}</div>
}

function Vazio({ texto = 'Sem dados para os filtros selecionados.' }: { texto?: string }) {
  return <p className="py-4 text-center text-xs text-slate-400">{texto}</p>
}

export function DashboardServidores({ dados }: { dados: ServidoresDashboard }) {
  const searchParams = useSearchParams()
  const hrefDetalhe = (item: RankingAberto) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('detalhe', item.tipo)
    params.set('titulo', item.titulo)
    if (item.valor) params.set('valor', item.valor)
    else params.delete('valor')
    return `/servidores/dashboard?${params}`
  }
  const retornoDashboard = `/servidores/dashboard?${searchParams}`
  const hrefServidor = (id: string) => `/servidores/${id}?retorno=${encodeURIComponent(retornoDashboard)}`
  const maior = dados.maioresRemuneracoes[0]?.valor || 0
  const vinculos = useMemo(() => { const total = Math.max(dados.porVinculo.reduce((s, i) => s + i.servidores, 0), 1); const cores = ['#1677B8', '#16845D', '#E5B847', '#8B5CF6', '#94A3B8']; const acumulado = dados.porVinculo.reduce<{ cursor: number; partes: string[] }>((acc, item, i) => { const fim = acc.cursor + item.servidores / total * 100; return { cursor: fim, partes: [...acc.partes, `${cores[i % cores.length]} ${acc.cursor}% ${fim}%`] } }, { cursor: 0, partes: [] }); return { total, cores, gradiente: `conic-gradient(${acumulado.partes.join(',')})` } }, [dados.porVinculo])

  // Todas as seções começam recolhidas; cada uma abre e fecha sozinha.
  return <div className="grid items-start gap-2 lg:grid-cols-2">
    <PainelRecolhivel titulo="Panorama dos servidores" icone={<LayoutGrid />} className="lg:col-span-2">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4"><CardResumo titulo="Servidores" valor={dados.total.toLocaleString('pt-BR')} detalhe="registros da competência" icone={Users} cor="#5B5FC7" href={hrefDetalhe({ tipo: 'remuneracao', titulo: 'Servidores da competência' })} /><CardResumo titulo="Folha bruta" valor={moeda(dados.totalRemuneracao)} detalhe="total de proventos" icone={Banknote} cor="#1677B8" href={hrefDetalhe({ tipo: 'remuneracao', titulo: 'Folha por remuneração' })} /><CardResumo titulo="Média salarial" valor={moeda(dados.mediaBruta)} detalhe={`mediana ${moeda(dados.medianaBruta)}`} icone={WalletCards} cor="#16845D" href={hrefDetalhe({ tipo: 'remuneracao', titulo: 'Remunerações da competência' })} /><CardResumo titulo="Maior remuneração" valor={moeda(maior)} detalhe="maior valor bruto" icone={TrendingUp} cor="#A87512" href={hrefDetalhe({ tipo: 'remuneracao', titulo: '100 maiores remunerações' })} /></div>
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Servidores por vínculo" icone={<PieChart />}>
      <div className="flex flex-col items-center gap-3 sm:flex-row"><div className="relative h-28 w-28 shrink-0 rounded-full" style={{ background: vinculos.gradiente }}><div className="absolute inset-[1.1rem] flex flex-col items-center justify-center rounded-full bg-white"><strong className="text-base text-institutional">{vinculos.total.toLocaleString('pt-BR')}</strong><span className="text-[10px] text-slate-400">servidores</span></div></div><div className="w-full space-y-0.5">{dados.porVinculo.map((item, i) => <Link scroll={false} href={hrefDetalhe({ tipo: 'vinculo', titulo: `Vínculo · ${item.nome}`, valor: item.nome })} key={item.nome} className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[11px] hover:bg-slate-50"><span className="flex min-w-0 items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: vinculos.cores[i % vinculos.cores.length] }} /><span className="truncate first-letter:uppercase">{item.nome}</span></span><strong className="tabular-nums">{item.servidores.toLocaleString('pt-BR')}</strong></Link>)}</div></div>
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Distribuição da folha por faixa salarial" icone={<Layers />}>
      <FaixasSalariais itens={dados.faixasSalariais} />
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Gasto por órgão/secretaria" icone={<Building2 />}>
      <GrupoBarras titulo="Gasto por órgão/secretaria" itens={dados.porSecretaria} tipo="orgao" cor="#1677B8" hrefDetalhe={hrefDetalhe} />
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Gasto por lotação" icone={<MapPin />}>
      <GrupoBarras titulo="Gasto por lotação" itens={dados.porLotacao} tipo="lotacao" cor="#A87512" hrefDetalhe={hrefDetalhe} />
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Gasto por cargo" icone={<BriefcaseBusiness />}>
      <GrupoBarras titulo="Gasto por cargo" itens={dados.porCargo} tipo="cargo" cor="#16845D" hrefDetalhe={hrefDetalhe} />
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Maiores gratificações" icone={<Award />}>
      <RankingPessoas titulo="Maiores gratificações" tipo="gratificacao" itens={dados.maioresGratificacoes} cor="#8B5CF6" hrefDetalhe={hrefDetalhe} hrefServidor={hrefServidor} />
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Maiores remunerações" icone={<BarChart3 />}>
      <RankingPessoas titulo="Maiores remunerações" tipo="remuneracao" itens={dados.maioresRemuneracoes} cor="#1677B8" hrefDetalhe={hrefDetalhe} hrefServidor={hrefServidor} />
    </PainelRecolhivel>
    <PainelRecolhivel titulo="Maiores aumentos" icone={<ArrowUp />} subtitulo="Comparação com a competência anterior">
      <RankingAumentos itens={dados.maioresAumentos} hrefServidor={hrefServidor} />
    </PainelRecolhivel>
  </div>
}
