import type { Prisma } from '@prisma/client'
import { normalizarTexto } from '@/lib/busca'

/**
 * Classificação dos vínculos dos servidores. O texto vem livre das integrações
 * (ex.: "contrato prazo determ. (rju)", "servidor público não efetivo"), então é agrupado
 * em categorias para exibir o selo e montar o filtro. Serve ao cliente e ao servidor.
 */

export type CategoriaVinculo = 'efetivo' | 'temporario' | 'comissionado' | 'nao-efetivo' | 'agente-politico' | 'aposentado' | 'pensionista' | 'outro'

export const VINCULOS: Record<Exclude<CategoriaVinculo, 'outro'>, { label: string; cor: string }> = {
  efetivo: { label: 'Efetivo', cor: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  temporario: { label: 'Temporário', cor: 'border-amber-200 bg-amber-50 text-amber-800' },
  comissionado: { label: 'Comissionado', cor: 'border-violet-200 bg-violet-50 text-violet-700' },
  'nao-efetivo': { label: 'Não efetivo', cor: 'border-violet-200 bg-violet-50 text-violet-700' },
  'agente-politico': { label: 'Agente político', cor: 'border-blue-200 bg-blue-50 text-blue-700' },
  aposentado: { label: 'Aposentado', cor: 'border-slate-200 bg-slate-100 text-slate-700' },
  pensionista: { label: 'Pensionista', cor: 'border-rose-200 bg-rose-50 text-rose-700' },
}

const COR_OUTRO = 'border-slate-200 bg-slate-50 text-slate-600'

/** A ordem importa: "contrato prazo determ. (rju)" é temporário e "não efetivo" não é efetivo. */
export function categoriaVinculo(valor: string | null | undefined): CategoriaVinculo {
  const texto = normalizarTexto(valor || '')
  if (!texto) return 'outro'
  if (/prazo determ|tempor|contrat/.test(texto)) return 'temporario'
  if (/comission/.test(texto)) return 'comissionado'
  if (/nao efetiv/.test(texto)) return 'nao-efetivo'
  if (/agente pol|politic/.test(texto)) return 'agente-politico'
  if (/aposent/.test(texto)) return 'aposentado'
  if (/pension/.test(texto)) return 'pensionista'
  if (/efetiv|estatut/.test(texto)) return 'efetivo'
  return 'outro'
}

/** Selo do vínculo: rótulo curto, classes de cor e o texto original para o title. */
export function vinculoServidor(valor: string | null | undefined) {
  const categoria = categoriaVinculo(valor)
  const original = valor?.trim() || 'Não informado'
  if (categoria === 'outro') return { categoria, label: original.charAt(0).toLocaleUpperCase('pt-BR') + original.slice(1), cor: COR_OUTRO, original }
  return { categoria, ...VINCULOS[categoria], original }
}

/**
 * Condição Prisma equivalente a categoriaVinculo(). A collation do banco ignora acentos,
 * então "nao efetiv" também encontra "não efetivo".
 */
export function filtroVinculo(categoria: string): Prisma.ServidorWhereInput {
  const contem = (trecho: string): Prisma.ServidorWhereInput => ({ vinculo: { contains: trecho } })
  const naoTemporario: Prisma.ServidorWhereInput[] = [{ NOT: contem('prazo determ') }, { NOT: contem('tempor') }, { NOT: contem('contrat') }]
  switch (categoria) {
    case 'temporario': return { OR: [contem('prazo determ'), contem('tempor'), contem('contrat')] }
    case 'comissionado': return { AND: [contem('comission'), ...naoTemporario] }
    case 'nao-efetivo': return { AND: [contem('nao efetiv'), { NOT: contem('comission') }, ...naoTemporario] }
    case 'agente-politico': return { OR: [contem('agente pol'), contem('politic')] }
    case 'aposentado': return contem('aposent')
    case 'pensionista': return contem('pension')
    case 'efetivo': return {
      AND: [
        { OR: [contem('efetiv'), contem('estatut')] },
        { NOT: contem('nao efetiv') }, { NOT: contem('comission') }, { NOT: contem('aposent') }, { NOT: contem('pension') },
        ...naoTemporario,
      ],
    }
    default: return { vinculo: categoria }
  }
}

/** Termos como "temporário" ou "comissionado" também encontram o vínculo pela categoria. */
export function sinonimosVinculo(termo: string): Prisma.ServidorWhereInput[] {
  const normalizado = normalizarTexto(termo)
  if (normalizado.length < 4) return []
  return (Object.keys(VINCULOS) as Array<keyof typeof VINCULOS>)
    .filter((categoria) => normalizarTexto(VINCULOS[categoria].label).startsWith(normalizado))
    .map(filtroVinculo)
}
