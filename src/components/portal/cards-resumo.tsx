"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight, FileCheck2, Scale, TrendingUp, Users, WalletCards, type LucideIcon } from "lucide-react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { statusLicitacao } from "@/app/licitacoes/status"
import type { ItemResumo, ResumoCards } from "@/lib/site-data"

type Tipo = "receitas" | "despesas" | "licitacoes" | "contratos"

interface Props {
  ano: number
  valores: Record<Tipo, number>
  resumo: ResumoCards
}

const CARDS: Array<{
  tipo: Tipo
  rotulo: (ano: number) => string
  icone: LucideIcon
  dinheiro: boolean
  iconeFundo: string
  iconeCor: string
  fundo: string
  cor: string
}> = [
  { tipo: "receitas", rotulo: (a) => `Receitas ${a}`, icone: TrendingUp, dinheiro: true, iconeFundo: "var(--amazon-green)", iconeCor: "#ffffff", fundo: "linear-gradient(135deg, #ffffff 58%, #e8f6f0 100%)", cor: "var(--amazon-green)" },
  { tipo: "despesas", rotulo: (a) => `Despesas ${a}`, icone: WalletCards, dinheiro: true, iconeFundo: "#b42318", iconeCor: "#ffffff", fundo: "linear-gradient(135deg, #ffffff 58%, #fdebea 100%)", cor: "#b42318" },
  { tipo: "licitacoes", rotulo: (a) => `Licitações ${a}`, icone: Scale, dinheiro: false, iconeFundo: "var(--institutional-gold)", iconeCor: "var(--institutional-blue)", fundo: "linear-gradient(135deg, #ffffff 58%, #fff5d9 100%)", cor: "#9d721f" },
  { tipo: "contratos", rotulo: (a) => `Contratos ativos ${a}`, icone: FileCheck2, dinheiro: false, iconeFundo: "var(--digital-blue)", iconeCor: "#ffffff", fundo: "linear-gradient(135deg, #ffffff 58%, #e7f3fa 100%)", cor: "var(--digital-blue)" },
]

const moeda = (valor: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(valor)

/** "R$ 271,5 mi": cabe numa linha de lista sem perder a ordem de grandeza. */
function moedaCurta(valor: number) {
  const abs = Math.abs(valor)
  const sinal = valor < 0 ? "− " : ""
  if (abs >= 1e9) return `${sinal}R$ ${(abs / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} bi`
  if (abs >= 1e6) return `${sinal}R$ ${(abs / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`
  if (abs >= 1e3) return `${sinal}R$ ${(abs / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`
  return `${sinal}${moeda(abs)}`
}

const porcento = (parte: number, todo: number) =>
  todo > 0 ? `${((parte / todo) * 100).toLocaleString("pt-BR", { maximumFractionDigits: parte / todo < 0.1 ? 1 : 0 })}%` : "—"

export function CardsResumo({ ano, valores, resumo }: Props) {
  const [aberto, setAberto] = useState<Tipo | null>(null)
  const card = CARDS.find((c) => c.tipo === aberto)

  return (
    <>
      <div className="mt-2 grid grid-cols-2 gap-1.5 text-left sm:mt-5 sm:gap-3 lg:grid-cols-4">
        {CARDS.map((item) => {
          const valor = item.dinheiro ? moeda(valores[item.tipo]) : valores[item.tipo].toLocaleString("pt-BR")
          return (
            <button
              key={item.tipo}
              type="button"
              onClick={() => setAberto(item.tipo)}
              aria-haspopup="dialog"
              aria-label={`${item.rotulo(ano)}: ${valor}. Ver resumo`}
              className="group relative flex min-w-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-xl bg-white p-2 text-left shadow-[0_5px_14px_rgba(6,24,44,0.13)] outline-none transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(6,24,44,0.20)] focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-institutional sm:gap-3 sm:rounded-2xl sm:p-4"
              style={{ background: item.fundo }}
            >
              <span className="pointer-events-none absolute -right-7 -top-8 h-20 w-20 rounded-full opacity-[0.09] transition-transform duration-300 group-hover:scale-125" style={{ backgroundColor: item.iconeFundo }} aria-hidden="true" />
              <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-[0_3px_8px_rgba(6,24,44,0.14)] transition-transform duration-200 group-hover:scale-105 sm:h-12 sm:w-12 sm:rounded-xl sm:shadow-[0_6px_14px_rgba(6,24,44,0.18)]" style={{ backgroundColor: item.iconeFundo, color: item.iconeCor }} aria-hidden="true">
                <item.icone className="h-3.5 w-3.5 sm:h-6 sm:w-6" strokeWidth={2.2} />
              </span>
              <span className="relative min-w-0">
                <span className="line-clamp-1 block text-[8px] font-bold uppercase leading-3 tracking-[0.03em] sm:text-[11px] sm:tracking-[0.06em]" style={{ color: item.cor }}>{item.rotulo(ano)}</span>
                <span className="mt-0.5 block truncate text-[13px] font-extrabold tracking-[-0.035em] sm:text-xl" style={{ color: item.cor }}>{valor}</span>
              </span>
            </button>
          )
        })}
      </div>

      <Dialog open={aberto !== null} onOpenChange={(abrir) => { if (!abrir) setAberto(null) }}>
        <DialogContent className="max-w-3xl">
          {card && (
            <div role="dialog" aria-modal="true" aria-labelledby="resumo-card-titulo" className="text-text-primary">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em]" style={{ color: card.cor }}>
                <card.icone className="h-3.5 w-3.5" aria-hidden="true" />
                Resumo de {ano}
              </p>
              <h2 id="resumo-card-titulo" className="mt-0.5 text-lg font-extrabold text-institutional sm:text-xl">
                {TITULOS[card.tipo]}
              </h2>
              {card.tipo === "receitas" && <ConteudoReceitas resumo={resumo} cor={card.cor} />}
              {card.tipo === "despesas" && <ConteudoDespesas resumo={resumo} cor={card.cor} />}
              {card.tipo === "licitacoes" && <ConteudoLicitacoes resumo={resumo} cor={card.cor} />}
              {card.tipo === "contratos" && <ConteudoContratos resumo={resumo} cor={card.cor} />}
              <Link
                href={`/${card.tipo}?ano=${ano}`}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-institutional px-4 py-2 text-[13px] font-bold text-white transition hover:bg-digital"
              >
                Ver {card.tipo === "contratos" ? "todos os contratos" : `todas as ${card.tipo === "licitacoes" ? "licitações" : card.tipo}`}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

const TITULOS: Record<Tipo, string> = {
  receitas: "De onde veio o dinheiro",
  despesas: "Para onde foi o dinheiro",
  licitacoes: "Como o município está comprando",
  contratos: "Contratos em vigor",
}

function Numeros({ itens }: { itens: Array<{ rotulo: string; valor: string; nota?: string }> }) {
  return (
    <dl className={`mt-3 grid gap-px overflow-hidden rounded-xl bg-slate-100 ${itens.length >= 3 ? "grid-cols-3" : itens.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {itens.map((i) => (
        <div key={i.rotulo} className="bg-slate-50 px-3 py-2">
          <dt className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">{i.rotulo}</dt>
          <dd className="text-[14px] font-extrabold tabular-nums text-institutional sm:text-base">{i.valor}</dd>
          {i.nota && <dd className="text-[10.5px] leading-tight text-slate-500">{i.nota}</dd>}
        </div>
      ))}
    </dl>
  )
}

/** Blocos de lista: lado a lado a partir de telas medias. */
function Grade({ children }: { children: ReactNode }) {
  return <div className="grid gap-x-8 sm:grid-cols-2">{children}</div>
}

/**
 * Lista com barra de participacao numa linha so: nome | barra | valor | %.
 * Um so tom por lista (a barra mostra tamanho, nao identidade); negativos (deducoes) ficam sem barra.
 */
function Lista({ titulo, itens, total, cor, formato = "moeda", nota, destaque }: {
  titulo: string
  itens: ItemResumo[]
  total: number
  cor: string
  formato?: "moeda" | "quantidade"
  nota?: string
  destaque?: { rotulo: string; href: string; texto: string }
}) {
  if (itens.length === 0) return null
  const maximo = Math.max(...itens.map((i) => i.valor), 1)
  return (
    <section className="mt-4 min-w-0">
      <h3 className="border-b border-slate-100 pb-1 text-[10.5px] font-bold uppercase tracking-[0.07em] text-slate-500">{titulo}</h3>
      {nota && <p className="mt-1 text-[11px] leading-snug text-slate-500">{nota}</p>}
      <ul className="mt-1.5">
        {itens.map((i) => (
          <li key={i.rotulo} className="grid grid-cols-[minmax(0,1fr)_minmax(2.5rem,26%)_auto] items-center gap-x-2.5 py-[5px]">
            <span className="flex min-w-0 items-center gap-1 text-[12.5px] leading-tight text-text-primary">
              <span className="truncate" title={i.rotulo}>{i.rotulo}</span>
              {destaque?.rotulo === i.rotulo && (
                <Link href={destaque.href} className="shrink-0 rounded px-1 text-[10.5px] font-semibold text-digital hover:bg-blue-50 hover:underline">{destaque.texto}</Link>
              )}
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              {i.valor > 0 && <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (i.valor / maximo) * 100)}%`, backgroundColor: cor }} />}
            </span>
            <span className="flex items-baseline justify-end gap-1.5 tabular-nums">
              <strong className={`text-[12.5px] font-bold ${i.valor < 0 ? "text-slate-500" : "text-institutional"}`} title={formato === "moeda" ? moeda(i.valor) : undefined}>
                {formato === "moeda" ? moedaCurta(i.valor) : i.valor.toLocaleString("pt-BR")}
              </strong>
              <span className="w-8 text-right text-[10.5px] text-slate-400">{i.valor >= 0 ? porcento(i.valor, total) : ""}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ConteudoDespesas({ resumo, cor }: { resumo: ResumoCards; cor: string }) {
  const d = resumo.despesas
  return (
    <>
      <Numeros itens={[
        { rotulo: "Empenhado", valor: moedaCurta(d.empenhado), nota: "valor reservado" },
        { rotulo: "Liquidado", valor: moedaCurta(d.liquidado), nota: "entrega conferida" },
        { rotulo: "Pago", valor: moedaCurta(d.pago), nota: `${porcento(d.pago, d.empenhado)} do empenhado` },
      ]} />
      <Lista
        titulo="Por tipo de gasto"
        itens={d.porTipo}
        total={d.empenhado}
        cor={cor}
        destaque={{ rotulo: "Folha de pessoal e encargos", href: `/servidores?ano=${resumo.ano}`, texto: "ver servidores" }}
      />
      <Grade>
        <Lista titulo="Por área" itens={d.porArea} total={d.empenhado} cor={cor} />
        <Lista titulo="Por órgão" itens={d.porOrgao} total={d.empenhado} cor={cor} />
      </Grade>
      <Lista titulo="Maiores fornecedores (sem a folha)" itens={d.fornecedores} total={d.empenhado} cor={cor} />
    </>
  )
}

function ConteudoReceitas({ resumo, cor }: { resumo: ResumoCards; cor: string }) {
  const r = resumo.receitas
  return (
    <>
      <Numeros itens={[
        { rotulo: "Previsto", valor: moedaCurta(r.previsto), nota: "no orçamento" },
        { rotulo: "Arrecadado", valor: moedaCurta(r.arrecadado), nota: `${porcento(r.arrecadado, r.previsto)} do previsto` },
      ]} />
      <Lista
        titulo="Por origem"
        nota="As deduções são a parte dos impostos que vai para o FUNDEB e volta como receita da Educação."
        itens={r.porOrigem}
        total={r.arrecadado}
        cor={cor}
      />
      <Grade>
        <Lista titulo="Por entidade" itens={r.porEntidade} total={r.arrecadado} cor={cor} />
        <Lista titulo="Maiores receitas" itens={r.maiores} total={r.arrecadado} cor={cor} />
      </Grade>
    </>
  )
}

function ConteudoLicitacoes({ resumo, cor }: { resumo: ResumoCards; cor: string }) {
  const l = resumo.licitacoes
  return (
    <>
      <Numeros itens={[{ rotulo: "Processos", valor: l.total.toLocaleString("pt-BR"), nota: `abertos em ${resumo.ano}` }]} />
      <Grade>
        <Lista titulo="Por modalidade" itens={l.porModalidade} total={l.total} cor={cor} formato="quantidade" />
        <Lista
          titulo="Por situação"
          itens={l.porStatus.map((s) => ({ ...s, rotulo: statusLicitacao(s.rotulo).label }))}
          total={l.total}
          cor={cor}
          formato="quantidade"
        />
      </Grade>
    </>
  )
}

function ConteudoContratos({ resumo, cor }: { resumo: ResumoCards; cor: string }) {
  const c = resumo.contratos
  return (
    <>
      <Numeros itens={[
        { rotulo: "Contratos", valor: c.total.toLocaleString("pt-BR"), nota: "assinados no ano, em vigor" },
        { rotulo: "Valor total", valor: moedaCurta(c.valor), nota: "com aditivos" },
      ]} />
      <Grade>
        <Lista titulo="Por entidade" itens={c.porOrgao} total={c.valor} cor={cor} />
        <Lista titulo="Maiores fornecedores" itens={c.fornecedores} total={c.valor} cor={cor} />
      </Grade>
      <p className="mt-4 flex items-start gap-1.5 text-[11px] text-slate-500">
        <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        A folha de pagamento não entra aqui: servidores e contratados por tempo determinado estão em Servidores.
      </p>
    </>
  )
}
