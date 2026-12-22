import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, FileText, Paperclip, SearchX } from "lucide-react"

/**
 * Blocos das páginas de detalhe (despesa, receita, licitação, contrato, convênio, diária,
 * transferência e servidor). Visual único: cartões brancos com borda fina, sem sombras
 * pesadas, e a cor da área (--portal-accent, de .portal-page--<area>) só nos detalhes.
 */

export function formatarMoeda(valor: number | null | undefined): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(valor ?? 0)
}

/** Datas do portal sao gravadas no fuso de Manaus. */
export function formatarData(data: Date | null | undefined): string {
  return data ? data.toLocaleDateString('pt-BR', { timeZone: 'America/Manaus' }) : '-'
}

/** Classes do contêiner de uma página de detalhe da área (cores e espaçamento). */
export function classeDetalhe(area: 'despesas' | 'receitas' | 'licitacoes' | 'contratos' | 'convenios' | 'diarias' | 'transferencias' | 'servidores') {
  return `portal-detail portal-page portal-page--${area} container mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6`
}

export function Voltar({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-2 inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 transition hover:text-digital">
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> {children}
    </Link>
  )
}

const TONS_SELO = {
  neutro: 'bg-slate-100 text-slate-600 ring-slate-200',
  sucesso: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  alerta: 'bg-amber-50 text-amber-800 ring-amber-200',
  perigo: 'bg-red-50 text-red-700 ring-red-200',
  info: 'bg-blue-50 text-blue-700 ring-blue-200',
} as const

/** Etiqueta pequena (status, tipo, vínculo). `className` substitui o tom quando a página já tem suas cores. */
export function Selo({ children, tom = 'neutro', className, title }: { children: ReactNode; tom?: keyof typeof TONS_SELO; className?: string; title?: string }) {
  return (
    <span title={title} className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 ring-1 ring-inset first-letter:uppercase ${className ?? TONS_SELO[tom]}`}>
      {children}
    </span>
  )
}

export interface MetaDetalhe { icone?: ReactNode; texto: ReactNode }

/**
 * Cabeçalho da página de detalhe: área, título, selos, uma linha de destaque (ex.: credor) e
 * metadados curtos. `children` recebe textos longos (objeto, histórico).
 */
export function CabecalhoDetalhe({ categoria, icone, titulo, selos, destaque, meta = [], children }: {
  categoria: string
  icone?: ReactNode
  titulo: ReactNode
  selos?: ReactNode
  destaque?: ReactNode
  meta?: MetaDetalhe[]
  children?: ReactNode
}) {
  const metaVisivel = meta.filter((item) => item.texto !== null && item.texto !== undefined && item.texto !== '')
  return (
    <header className="mb-3 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div className="h-0.5 bg-[var(--portal-accent)] opacity-80" aria-hidden />
      <div className="px-3.5 py-3 sm:px-5 sm:py-4">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--portal-accent)] [&_svg]:h-3.5 [&_svg]:w-3.5">
          {icone}{categoria}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <h1 className="min-w-0 break-words text-lg font-extrabold leading-tight text-institutional sm:text-2xl">{titulo}</h1>
          {selos}
        </div>
        {destaque && <div className="mt-1 break-words text-sm font-bold text-text-primary">{destaque}</div>}
        {metaVisivel.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
            {metaVisivel.map((item, indice) => (
              <li key={indice} className="inline-flex min-w-0 items-center gap-1.5 [&_svg]:h-3.5 [&_svg]:w-3.5 [&_svg]:shrink-0 [&_svg]:text-slate-400">{item.icone}<span className="min-w-0 break-words">{item.texto}</span></li>
            ))}
          </ul>
        )}
        {children && <div className="mt-3 space-y-2">{children}</div>}
      </div>
    </header>
  )
}

export interface ItemResumo {
  rotulo: string
  /** Número é formatado como moeda; texto é exibido como está. */
  valor: number | string | null | undefined
  detalhe?: ReactNode
  tom?: 'padrao' | 'positivo' | 'negativo' | 'destaque' | 'suave'
  /** Barra de progresso de 0 a 100 (ex.: percentual realizado). */
  progresso?: number
}

const TONS_VALOR = {
  padrao: 'text-institutional',
  positivo: 'text-emerald-700',
  negativo: 'text-red-700',
  destaque: 'text-[var(--portal-accent)]',
  suave: 'text-slate-600',
} as const

/** Faixa de valores principais: um bloco só, colunas separadas por linhas finas. */
export function Resumo({ itens }: { itens: Array<ItemResumo | null | false | undefined> }) {
  const visiveis = itens.filter((item): item is ItemResumo => Boolean(item))
  if (visiveis.length === 0) return null
  // Lado a lado também no celular: até 3 colunas; com 4 itens, 2 x 2 no celular.
  const colunas = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }[Math.min(visiveis.length, 4) as 1 | 2 | 3 | 4]
  return (
    <dl className={`mb-3 grid gap-px overflow-hidden rounded-xl border border-slate-200/80 bg-slate-200/70 ${colunas}`}>
      {visiveis.map((item) => {
        const texto = typeof item.valor === 'number' || item.valor === null || item.valor === undefined ? formatarMoeda(item.valor as number | null | undefined) : item.valor
        return (
          <div key={item.rotulo} className="min-w-0 bg-white px-2.5 py-2 sm:px-4 sm:py-2.5">
            <dt className="truncate text-[9.5px] font-bold uppercase tracking-[0.06em] text-slate-500 sm:text-[10px]">{item.rotulo}</dt>
            <dd className={`mt-0.5 truncate text-[12.5px] font-extrabold tabular-nums tracking-[-0.02em] sm:text-[15px] ${TONS_VALOR[item.tom ?? 'padrao']}`} title={typeof texto === 'string' ? texto : undefined}>{texto}</dd>
            {item.progresso !== undefined && (
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(Math.min(Math.max(item.progresso, 0), 100))} aria-valuemin={0} aria-valuemax={100} aria-label={item.rotulo}>
                <div className="h-full rounded-full bg-[var(--portal-accent)]" style={{ width: `${Math.min(Math.max(item.progresso, 0), 100)}%` }} />
              </div>
            )}
            {item.detalhe && <dd className="mt-0.5 truncate text-[10px] text-slate-500 sm:text-[11px]">{item.detalhe}</dd>}
          </div>
        )
      })}
    </dl>
  )
}

/** Par rotulo/valor; nao renderiza nada quando o valor esta vazio. */
export function Campo({ rotulo, valor, className = '' }: { rotulo: string; valor: ReactNode; className?: string }) {
  if (valor === null || valor === undefined || valor === '') return null
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">{rotulo}</dt>
      <dd className="mt-0.5 break-words text-[13px] font-medium leading-5 text-text-primary">{valor}</dd>
    </div>
  )
}

/** Mantido para compatibilidade; as páginas usam Resumo. */
export function CartaoValor({ rotulo, valor, cor, detalhe }: { rotulo: string; valor: number | null | undefined; cor: string; detalhe?: string }) {
  const tom: ItemResumo['tom'] = cor.includes('emerald') ? 'positivo' : cor.includes('red') || cor.includes('rose') ? 'negativo' : 'padrao'
  return <Resumo itens={[{ rotulo, valor, detalhe, tom }]} />
}

export function Secao({ titulo, icone, extra, children, className = "mb-3" }: { titulo: string; icone?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-white ${className}`}>
      <header className="flex items-center gap-2 border-b border-slate-100 px-3.5 py-2 sm:px-4">
        {icone && <span className="flex shrink-0 [&_svg]:!h-4 [&_svg]:!w-4 [&_svg]:!text-slate-400" aria-hidden>{icone}</span>}
        <h2 className="min-w-0 truncate text-[13px] font-bold text-institutional">{titulo}</h2>
        {extra && <div className="ml-auto shrink-0 text-[11px] text-slate-500">{extra}</div>}
      </header>
      <div className="px-3.5 py-2.5 sm:px-4 sm:py-3">
        {children}
      </div>
    </section>
  )
}

/** Grade de Campos. */
export function Campos({ children }: { children: ReactNode }) {
  return <dl className="portal-detail-fields grid grid-cols-2 gap-x-4 gap-y-2.5 sm:gap-x-6 lg:grid-cols-3">{children}</dl>
}

export function TextoLongo({ rotulo, texto }: { rotulo: string; texto: string | null | undefined }) {
  if (!texto) return null
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">{rotulo}</p>
      <p className="mt-0.5 whitespace-pre-line break-words text-[13px] leading-relaxed text-slate-700">{texto}</p>
    </div>
  )
}

/** Observação discreta no rodapé de uma seção. */
export function Nota({ icone, children }: { icone?: ReactNode; children: ReactNode }) {
  return <p className="mt-3 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-slate-500 [&_svg]:mt-0.5 [&_svg]:h-3.5 [&_svg]:w-3.5 [&_svg]:shrink-0">{icone}{children}</p>
}

interface Anexo {
  id: string
  nomeArquivo: string
}

export function ListaAnexos({ anexos }: { anexos: Anexo[] }) {
  if (anexos.length === 0) return null
  return (
    <Secao titulo="Anexos" icone={<Paperclip aria-hidden />} extra={`${anexos.length} arquivo${anexos.length > 1 ? 's' : ''}`}>
      <ul className="-my-1 divide-y divide-slate-100">
        {anexos.map((anexo) => (
          <li key={anexo.id}>
            <a href={`/api/anexos/${anexo.id}`} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-2 py-2 text-[13px]">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-slate-700 group-hover:text-digital">{anexo.nomeArquivo}</span>
              <span className="shrink-0 text-[12px] font-medium text-digital">Abrir</span>
            </a>
          </li>
        ))}
      </ul>
    </Secao>
  )
}

export interface EmpenhoResumo {
  id: string
  numeroEmpenho: string
  exercicio: number
  dataEmpenho: Date | null
  tipoMovimento: string
  credorNome: string | null
  valorEmpenhado: number | null
  valorPago: number | null
}

/** Classes padrão das tabelas dentro das seções de detalhe. */
export const TABELA = {
  tabela: 'w-full text-[13px]',
  cabecalho: 'border-b border-slate-200 text-left text-[11px] font-medium text-slate-500',
  corpo: 'divide-y divide-slate-100',
}

/** Empenhos ligados a um processo licitatorio, com link para o detalhe de cada um. */
export function TabelaEmpenhos({ empenhos }: { empenhos: EmpenhoResumo[] }) {
  const empenhado = empenhos.reduce((t, e) => t + (e.valorEmpenhado ?? 0), 0)
  const pago = empenhos.reduce((t, e) => t + (e.valorPago ?? 0), 0)
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className={TABELA.tabela}>
        <thead>
          <tr className={TABELA.cabecalho}>
            <th className="py-2 pr-3 font-medium">Empenho</th>
            <th className="py-2 pr-3 font-medium">Credor</th>
            <th className="py-2 pr-3 text-right font-medium">Empenhado</th>
            <th className="py-2 text-right font-medium">Pago</th>
          </tr>
        </thead>
        <tbody className={TABELA.corpo}>
          {empenhos.map((e) => (
            <tr key={e.id} className="align-top">
              <td className="py-2 pr-3 whitespace-nowrap">
                <Link href={`/despesas/${e.id}`} className="font-medium text-digital hover:underline">{e.numeroEmpenho}/{e.exercicio}</Link>
                <p className="text-[11px] text-slate-500">
                  {formatarData(e.dataEmpenho)}{e.tipoMovimento === 'Anulação' && ' · anulação'}
                </p>
              </td>
              <td className="py-2 pr-3 min-w-[12rem] text-slate-700">{e.credorNome ?? '-'}</td>
              <td className={`py-2 pr-3 text-right whitespace-nowrap tabular-nums ${(e.valorEmpenhado ?? 0) < 0 ? 'text-red-700' : 'text-slate-900'}`}>{formatarMoeda(e.valorEmpenhado)}</td>
              <td className="py-2 text-right whitespace-nowrap tabular-nums font-medium text-emerald-700">{formatarMoeda(e.valorPago)}</td>
            </tr>
          ))}
        </tbody>
        {empenhos.length > 1 && (
          <tfoot>
            <tr className="border-t border-slate-200 font-semibold">
              <td className="py-2 pr-3" colSpan={2}>Total</td>
              <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">{formatarMoeda(empenhado)}</td>
              <td className="py-2 text-right whitespace-nowrap tabular-nums text-emerald-700">{formatarMoeda(pago)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

/** Conteudo do not-found.tsx de cada detalhe. */
export function NaoEncontrado({ titulo, href, rotulo }: { titulo: string; href: string; rotulo: string }) {
  return (
    <div className="container mx-auto px-4 py-16 text-center">
      <SearchX className="mx-auto mb-4 h-10 w-10 text-slate-300" aria-hidden />
      <h1 className="text-xl font-bold text-slate-900">{titulo}</h1>
      <p className="mt-2 text-sm text-slate-600">O endereço pode estar incorreto ou o registro foi removido do sistema de origem.</p>
      <Link href={href} className="mt-6 inline-block text-sm font-medium text-digital hover:underline">
        {rotulo}
      </Link>
    </div>
  )
}
