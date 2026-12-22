/**
 * Busca textual do portal.
 *
 * O texto digitado vira uma lista de termos e cada termo precisa aparecer em pelo menos um dos
 * campos pesquisados, em qualquer ordem. Assim "setor licitação" encontra "SEMUG - SETOR DE
 * LICITAÇÃO" e "maria professor" encontra a professora Maria.
 *
 * Acentos e maiúsculas são resolvidos pelo banco: as tabelas usam a collation
 * utf8mb4_unicode_ci (veja as migrations), em que "licitacao" e "LICITAÇÃO" são iguais.
 */

const PALAVRAS_VAZIAS = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'para', 'por', 'com'])
const LIMITE_TERMOS = 6

export function normalizarTexto(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
}

/** Termos úteis do texto digitado, sem pontuação nas pontas, sem repetição e sem artigos. */
export function termosBusca(texto?: string | null): string[] {
  const termos = (texto ?? '')
    .split(/\s+/)
    .map((termo) => termo.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean)
  const uteis = termos.filter((termo) => !PALAVRAS_VAZIAS.has(normalizarTexto(termo)))
  const vistos = new Set<string>()
  return (uteis.length > 0 ? uteis : termos)
    .filter((termo) => {
      const chave = normalizarTexto(termo)
      if (vistos.has(chave)) return false
      vistos.add(chave)
      return true
    })
    .slice(0, LIMITE_TERMOS)
}

/**
 * Condição Prisma: todos os termos, cada um em algum dos campos. `extras` acrescenta
 * alternativas por termo (ex.: sinônimos de vínculo). Sem termos, devolve null.
 */
export function filtroTermos<W>(campos: readonly string[], termos: string[], extras?: (termo: string) => W[]): W | null {
  if (termos.length === 0) return null
  return {
    AND: termos.map((termo) => ({
      OR: [...campos.map((campo) => ({ [campo]: { contains: termo } })), ...(extras?.(termo) ?? [])],
    })),
  } as W
}
