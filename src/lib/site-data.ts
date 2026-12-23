import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { filtroTermos, normalizarTexto, termosBusca } from '@/lib/busca'
import { categoriaVinculo, filtroVinculo, sinonimosVinculo, VINCULOS } from '@/lib/servidores/vinculo'

export interface SiteConfig {
  [key: string]: string | null
}

const DEFAULT_CONFIG = [
  { chave: 'nome_site', valor: 'Portal da Transparência', tipo: 'text', descricao: 'Nome do site' },
  { chave: 'descricao', valor: 'Acesso à informação pública municipal', tipo: 'text', descricao: 'Descrição do portal' },
  { chave: 'logo_url', valor: '', tipo: 'url', descricao: 'URL do logo' },
  { chave: 'favicon_url', valor: '', tipo: 'url', descricao: 'URL do favicon' },
  { chave: 'email_contato', valor: '', tipo: 'email', descricao: 'E-mail de contato' },
  { chave: 'telefone_contato', valor: '', tipo: 'text', descricao: 'Telefone de contato' },
  { chave: 'endereco', valor: '', tipo: 'text', descricao: 'Endereço da prefeitura' },
  { chave: 'facebook', valor: '', tipo: 'url', descricao: 'Link do Facebook' },
  { chave: 'instagram', valor: '', tipo: 'url', descricao: 'Link do Instagram' },
  { chave: 'youtube', valor: '', tipo: 'url', descricao: 'Link do YouTube' },
  { chave: 'twitter', valor: '', tipo: 'url', descricao: 'Link do Twitter/X' },
  { chave: 'link_pncp', valor: 'https://pncp.gov.br', tipo: 'url', descricao: 'Link do PNCP' },
  { chave: 'link_portal_nacional', valor: '', tipo: 'url', descricao: 'Link do Portal Nacional' },
  { chave: 'link_fala_br', valor: 'https://falabr.cgu.gov.br', tipo: 'url', descricao: 'Link do Fala.BR' },
  { chave: 'link_diario_oficial', valor: '', tipo: 'url', descricao: 'Link do Diário Oficial' },
  { chave: 'texto_rodape', valor: 'Portal da Transparência Municipal', tipo: 'text', descricao: 'Texto do rodapé' },
  { chave: 'cor_primaria', valor: '#059669', tipo: 'color', descricao: 'Cor primária (hex)' },
  { chave: 'cor_secundaria', valor: '#047857', tipo: 'color', descricao: 'Cor secundária (hex)' },
]

let criacaoConfigPadrao: Promise<void> | null = null

/**
 * Num banco vazio varias paginas chegam aqui juntas. No mesmo processo elas compartilham uma
 * unica insercao; entre processos, chave unica (P2002) ou deadlock do MySQL (P2034) significam
 * que outra requisicao ja criou as configuracoes padrao.
 */
function criarConfigPadrao(): Promise<void> {
  criacaoConfigPadrao ??= prisma.configuracaoSite
    .createMany({ data: DEFAULT_CONFIG, skipDuplicates: true })
    .then(() => undefined)
    .catch((erro) => {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(erro.code)) return
      throw erro
    })
    .finally(() => {
      criacaoConfigPadrao = null
    })
  return criacaoConfigPadrao
}

export async function getSiteConfig(): Promise<SiteConfig> {
  const configs = await prisma.configuracaoSite.findMany({
    orderBy: { ordem: 'asc' }
  })

  const configMap: SiteConfig = {}
  for (const c of configs) {
    configMap[c.chave] = c.valor
  }

  if (configs.length === 0) {
    await criarConfigPadrao()
    return DEFAULT_CONFIG.reduce((acc, c) => ({ ...acc, [c.chave]: c.valor }), {} as SiteConfig)
  }

  return configMap
}

/** Última carga concluída da integração contábil exibida no cabeçalho público. */
export async function getUltimaAtualizacaoDados(): Promise<string | null> {
  const ultima = await prisma.sincronizacaoLog.findFirst({
    where: {
      fonte: 'fiorilli',
      status: { in: ['SUCESSO', 'DIVERGENTE'] },
      finalizadoEm: { not: null },
    },
    orderBy: { finalizadoEm: 'desc' },
    select: { finalizadoEm: true },
  })

  return ultima?.finalizadoEm?.toISOString() ?? null
}

export async function getSiteConfigValue(key: string): Promise<string | null> {
  const config = await prisma.configuracaoSite.findUnique({
    where: { chave: key }
  })
  return config?.valor || null
}

export async function setSiteConfigValue(key: string, value: string, tipo = 'text'): Promise<void> {
  await prisma.configuracaoSite.upsert({
    where: { chave: key },
    update: { valor: value, updatedAt: new Date() },
    create: { chave: key, valor: value, tipo: tipo }
  })
}

export async function getAllConfigs() {
  return prisma.configuracaoSite.findMany({
    orderBy: { ordem: 'asc' }
  })
}

export async function saveConfig(chave: string, valor: string, tipo?: string, descricao?: string) {
  return prisma.configuracaoSite.upsert({
    where: { chave },
    update: { valor, tipo: tipo || undefined, descricao: descricao || undefined, updatedAt: new Date() },
    create: { chave, valor, tipo, descricao }
  })
}

/**
 * A Fiorilli grava a receita em arvore (totalizadores + linhas analiticas de nivel 10) e repete
 * as transferencias da Uniao/Estado em listagens proprias. Para nao somar o mesmo valor mais de
 * uma vez, as consultas usam so as linhas analiticas da receita orcamentaria, a menos que um
 * tipo especifico seja pedido.
 */
const RECEITAS_SEM_DUPLICIDADE: Prisma.ReceitaWhereInput = {
  OR: [{ fonte: { not: 'fiorilli' } }, { tipoReceita: 'orcamentaria', nivel: 10 }],
}

/**
 * Com um tipo pedido, so as linhas mais detalhadas daquele tipo: Uniao e Estado tambem vem em
 * arvore (niveis 3, 4 e 7), sem o nivel 10 da orcamentaria, e cada nivel repete o total.
 */
async function filtroTipoReceita(tipo?: string): Promise<Prisma.ReceitaWhereInput> {
  if (!tipo) return RECEITAS_SEM_DUPLICIDADE
  const { _max } = await prisma.receita.aggregate({ where: { fonte: 'fiorilli', tipoReceita: tipo }, _max: { nivel: true } })
  return { fonte: 'fiorilli', tipoReceita: tipo, nivel: _max.nivel ?? undefined }
}

/**
 * Despesas e receitas podem vir de duas integracoes. Num exercicio que tem dados da Fiorilli
 * (o sistema contabil oficial), so eles aparecem, para nao somar o mesmo gasto duas vezes.
 * Os da API da Prefeitura continuam no banco e voltam a aparecer se a Fiorilli deixar de
 * cobrir o exercicio; exercicios sem Fiorilli seguem como antes.
 */
async function anosComFiorilli(modelo: 'despesa' | 'receita' | 'licitacao' | 'contrato'): Promise<number[]> {
  const where = { fonte: 'fiorilli' }
  switch (modelo) {
    case 'despesa':
      return (await prisma.despesa.groupBy({ by: ['exercicio'], where })).map((g) => g.exercicio)
    case 'receita':
      return (await prisma.receita.groupBy({ by: ['exercicio'], where })).map((g) => g.exercicio)
    case 'licitacao':
      return (await prisma.licitacao.groupBy({ by: ['ano'], where })).map((g) => g.ano)
    case 'contrato':
      return (await prisma.contrato.groupBy({ by: ['ano'], where })).map((g) => g.ano)
  }
}

function prioridadeFiorilli(anos: number[], campo: 'exercicio' | 'ano' = 'exercicio') {
  return anos.length === 0 ? {} : { OR: [{ fonte: 'fiorilli' }, { [campo]: { notIn: anos } }] }
}

export async function despesasVisiveis(): Promise<Prisma.DespesaWhereInput> {
  return prioridadeFiorilli(await anosComFiorilli('despesa'))
}

/** Prioridade da Fiorilli + so linhas analiticas da receita orcamentaria (ou o `tipo` pedido). */
export async function receitasVisiveis(tipo?: string): Promise<Prisma.ReceitaWhereInput> {
  const [anos, porTipo] = await Promise.all([anosComFiorilli('receita'), filtroTipoReceita(tipo)])
  return { AND: [prioridadeFiorilli(anos), porTipo] }
}

/** Mesma regra por `ano`: num ano com licitacoes da Fiorilli, as da Prefeitura saem das consultas. */
export async function licitacoesVisiveis(): Promise<Prisma.LicitacaoWhereInput> {
  return prioridadeFiorilli(await anosComFiorilli('licitacao'), 'ano')
}

export async function contratosVisiveis(): Promise<Prisma.ContratoWhereInput> {
  return prioridadeFiorilli(await anosComFiorilli('contrato'), 'ano')
}

export type DirecaoOrdem = 'asc' | 'desc'

function ordenacao<C extends string>(
  campos: readonly C[],
  campo: string | undefined,
  ordem: string | undefined
): { [K in C]?: DirecaoOrdem } | null {
  if (!campo || !campos.includes(campo as C)) return null
  return { [campo]: ordem === 'asc' ? 'asc' : 'desc' } as { [K in C]?: DirecaoOrdem }
}

/** Tipos de receita da Fiorilli disponiveis no exercicio (vazio quando so ha dados da Prefeitura). */
export async function getReceitasTipos(exercicio: number): Promise<string[]> {
  const tipos = await prisma.receita.groupBy({
    by: ['tipoReceita'],
    where: { exercicio, fonte: 'fiorilli', tipoReceita: { not: null } },
  })
  const ordem = ['orcamentaria', 'uniao', 'estado']
  return tipos.map((t) => t.tipoReceita!).sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b))
}

/** Orgaos com despesa no exercicio, para o filtro da pagina. */
export async function getDespesasOrgaos(exercicio: number): Promise<string[]> {
  const orgaos = await prisma.despesa.groupBy({
    by: ['orgaoNome'],
    where: { exercicio, orgaoNome: { not: null }, AND: [await despesasVisiveis()] },
    orderBy: { orgaoNome: 'asc' },
  })
  return orgaos.map((o) => o.orgaoNome!)
}

/** Faixas de valor dos filtros de despesas (empenhado) e receitas (arrecadado). */
export const FAIXAS_VALOR = [
  { value: 'ate-10mil', label: 'Até R$ 10 mil', min: undefined, max: 10_000 },
  { value: '10mil-100mil', label: 'R$ 10 mil a 100 mil', min: 10_000, max: 100_000 },
  { value: '100mil-1mi', label: 'R$ 100 mil a 1 milhão', min: 100_000, max: 1_000_000 },
  { value: 'acima-1mi', label: 'Acima de R$ 1 milhão', min: 1_000_000, max: undefined },
] as const

function filtroFaixa(faixa?: string): { gte?: number; lt?: number } | null {
  const item = FAIXAS_VALOR.find((f) => f.value === faixa)
  if (!item) return null
  return { ...(item.min !== undefined ? { gte: item.min } : {}), ...(item.max !== undefined ? { lt: item.max } : {}) }
}

export const NOMES_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

const NOMES_TIPO_EMPENHO: Record<string, string> = { OR: 'Ordinário', ES: 'Estimativo', GL: 'Global', AN: 'Anulação' }

export interface OpcaoFiltro { value: string; label: string }

/** Opcoes dos filtros de despesas do exercicio, so com valores que existem nos dados. */
export async function getDespesasOpcoesFiltros(exercicio: number) {
  const base: Prisma.DespesaWhereInput = { exercicio, AND: [await despesasVisiveis()] }
  const valores = async (campo: 'orgaoNome' | 'unidadeNome' | 'elementoDespesaNome' | 'funcao' | 'programa' | 'modalidadeLicitacao' | 'tipoEmpenho') => {
    // Campo dinamico: o Prisma nao infere o tipo do resultado, entao a leitura e a ordem saem aqui.
    const linhas = await prisma.despesa.findMany({
      where: { ...base, [campo]: { not: null } },
      distinct: [campo],
      select: { [campo]: true } as Prisma.DespesaSelect,
    })
    return linhas
      .map((linha) => String((linha as Record<string, unknown>)[campo] ?? '').trim())
      .filter(Boolean)
      .sort((x, y) => x.localeCompare(y, 'pt-BR'))
  }
  const [orgaos, unidades, elementos, funcoes, programas, modalidades, tipos, fontes, meses] = await Promise.all([
    valores('orgaoNome'), valores('unidadeNome'), valores('elementoDespesaNome'), valores('funcao'),
    valores('programa'), valores('modalidadeLicitacao'), valores('tipoEmpenho'),
    prisma.despesa.groupBy({ by: ['fonteRecurso', 'fonteRecursoNome'], where: { ...base, fonteRecurso: { not: null } }, orderBy: { fonteRecurso: 'asc' } }),
    prisma.despesa.aggregate({ where: { ...base, dataEmpenho: { not: null } }, _min: { dataEmpenho: true }, _max: { dataEmpenho: true } }),
  ])
  const simples = (lista: string[]): OpcaoFiltro[] => lista.map((v) => ({ value: v, label: v }))
  const primeiroMes = meses._min.dataEmpenho?.getFullYear() === exercicio ? meses._min.dataEmpenho.getMonth() + 1 : 1
  const ultimoMes = meses._max.dataEmpenho?.getFullYear() === exercicio ? meses._max.dataEmpenho.getMonth() + 1 : 12
  const fontesUnicas = new Map<string, string>()
  for (const f of fontes) if (!fontesUnicas.has(f.fonteRecurso!)) fontesUnicas.set(f.fonteRecurso!, f.fonteRecursoNome ? `${f.fonteRecurso} - ${f.fonteRecursoNome}` : f.fonteRecurso!)

  return {
    meses: meses._max.dataEmpenho
      ? NOMES_MESES.map((nome, i) => ({ value: String(i + 1), label: nome })).slice(primeiroMes - 1, ultimoMes)
      : [],
    orgaos: simples(orgaos),
    unidades: simples(unidades),
    elementos: simples(elementos),
    funcoes: simples(funcoes),
    programas: simples(programas),
    modalidades: simples(modalidades),
    tiposEmpenho: tipos.map((t) => ({ value: t, label: NOMES_TIPO_EMPENHO[t] || t })),
    fontes: [...fontesUnicas].map(([value, label]) => ({ value, label })),
    faixas: FAIXAS_VALOR.map(({ value, label }) => ({ value, label })),
  }
}

/** Opcoes dos filtros de receitas do exercicio (sobre as linhas visiveis da receita orcamentaria). */
export async function getReceitasOpcoesFiltros(exercicio: number) {
  const visiveis = await receitasVisiveis()
  const [categorias, fontes, origens] = await Promise.all([
    prisma.receita.groupBy({ by: ['categoriaEconomica'], where: { exercicio, AND: [visiveis] }, orderBy: { categoriaEconomica: 'asc' } }),
    prisma.receita.groupBy({ by: ['fonteRecurso', 'fonteRecursoNome'], where: { exercicio, fonteRecurso: { not: null }, AND: [visiveis] }, orderBy: { fonteRecurso: 'asc' } }),
    // Nivel 2 da arvore da natureza: "1100..." Impostos, "1700..." Transferencias etc.
    prisma.receita.findMany({ where: { exercicio, nivel: 2 }, select: { codigoNatureza: true, naturezaReceita: true }, orderBy: { codigoNatureza: 'asc' } }),
  ])
  const fontesUnicas = new Map<string, string>()
  for (const f of fontes) if (!fontesUnicas.has(f.fonteRecurso!)) fontesUnicas.set(f.fonteRecurso!, f.fonteRecursoNome ? `${f.fonteRecurso} - ${f.fonteRecursoNome}` : f.fonteRecurso!)
  const origensUnicas = new Map<string, string>()
  for (const o of origens) {
    const prefixo = o.codigoNatureza.slice(0, 2)
    if (/^\d{2}$/.test(prefixo) && !origensUnicas.has(prefixo)) origensUnicas.set(prefixo, rotuloNatureza(o.naturezaReceita))
  }

  return {
    categorias: categorias.map((c) => ({ value: c.categoriaEconomica, label: c.categoriaEconomica })),
    origens: [...origensUnicas].map(([value, label]) => ({ value, label })),
    fontes: [...fontesUnicas].map(([value, label]) => ({ value, label })),
    faixas: FAIXAS_VALOR.map(({ value, label }) => ({ value, label })),
  }
}

/** "IMPOSTOS, TAXAS E CONTRIBUIÇÕES DE MELHORIA" -> "Impostos, taxas e contribuições de melhoria". */
function rotuloNatureza(texto: string) {
  const limpo = texto.trim().replace(/\.$/, '').toLocaleLowerCase('pt-BR')
  return limpo.charAt(0).toLocaleUpperCase('pt-BR') + limpo.slice(1)
}

export async function getDiariasOrgaos(exercicio: number): Promise<string[]> {
  const orgaos = await prisma.diaria.groupBy({
    by: ['orgaoNome'],
    where: { exercicio, orgaoNome: { not: null } },
    orderBy: { orgaoNome: 'asc' },
  })
  return orgaos.map((o) => o.orgaoNome!)
}

export interface SiteStats {
  totalReceitas: number
  totalDespesas: number
  totalLicitacoes: number
  totalContratos: number
}

export interface PaginationInput {
  page?: number
  pageSize?: number
}

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResult<T> {
  data: T[]
  pagination: PaginationMeta
}

const DEFAULT_PAGE_SIZE = 50
const MAX_PAGE_SIZE = 100

export function getPagination(input?: PaginationInput) {
  const page = Math.max(1, Math.floor(input?.page || 1))
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(input?.pageSize || DEFAULT_PAGE_SIZE)))

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
  }
}

export function parsePaginationParams(params: { page?: string; limit?: string }): PaginationInput {
  return {
    page: params.page ? Number(params.page) : undefined,
    pageSize: params.limit ? Number(params.limit) : undefined,
  }
}

function buildPaginatedResult<T>(data: T[], total: number, page: number, pageSize: number): PaginatedResult<T> {
  return {
    data,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  }
}

export async function getSiteStats(ano = new Date().getFullYear()): Promise<SiteStats> {

  const [receitasWhere, despesasWhere, licitacoesWhere, contratosWhere] = await Promise.all([
    receitasVisiveis(), despesasVisiveis(), licitacoesVisiveis(), contratosVisiveis(),
  ])

  const [receitas, despesas, licitacoes, contratos] = await Promise.all([
    prisma.receita.aggregate({
      _sum: { valorArrecadado: true },
      where: { exercicio: ano, AND: [receitasWhere] }
    }),
    prisma.despesa.aggregate({
      _sum: { valorEmpenhado: true },
      where: { exercicio: ano, AND: [despesasWhere] }
    }),
    prisma.licitacao.count({
      where: { ano, AND: [licitacoesWhere] }
    }),
    prisma.contrato.count({
      where: { ano, status: 'vigente', AND: [contratosWhere] }
    })
  ])

  return {
    totalReceitas: receitas._sum.valorArrecadado || 0,
    totalDespesas: despesas._sum.valorEmpenhado || 0,
    totalLicitacoes: licitacoes,
    totalContratos: contratos
  }
}

/** Uma linha de resumo: rotulo + valor (e, quando faz sentido, a quantidade de registros). */
export interface ItemResumo { rotulo: string; valor: number; quantidade?: number }

/** Agrupa, ordena do maior para o menor e junta a cauda em "Outros". */
function topComOutros(itens: ItemResumo[], limite: number, rotuloOutros = 'Outros'): ItemResumo[] {
  const ordenados = itens.filter((i) => i.valor !== 0 || (i.quantidade ?? 0) > 0).sort((a, b) => b.valor - a.valor)
  if (ordenados.length <= limite + 1) return ordenados
  const cauda = ordenados.slice(limite)
  return [
    ...ordenados.slice(0, limite),
    { rotulo: rotuloOutros, valor: cauda.reduce((t, i) => t + i.valor, 0), quantidade: cauda.reduce((t, i) => t + (i.quantidade ?? 0), 0) },
  ]
}

/** "SECRETARIA MUNICIPAL DE SAUDE" -> "Secretaria Municipal De Saude" so quando o texto vem todo em caixa alta. */
function capitalizar(texto: string) {
  const limpo = texto.trim().replace(/[.]$/, '')
  if (limpo !== limpo.toLocaleUpperCase('pt-BR')) return limpo
  const minusculas = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em', 'para', 'por', 'com'])
  return limpo.toLocaleLowerCase('pt-BR').split(/\s+/).map((palavra, i) => {
    if (i > 0 && minusculas.has(palavra)) return palavra
    if (/^(sus|fundeb|fnde|saae|fpm|icms|ipva|iptu|itbi|issqn|irrf|cide|fep|ii|iii|iv)$/i.test(palavra.replace(/[^a-z]/gi, ''))) return palavra.toLocaleUpperCase('pt-BR')
    return palavra.charAt(0).toLocaleUpperCase('pt-BR') + palavra.slice(1)
  }).join(' ')
}

/** 3 primeiros digitos da natureza da receita -> nome para o cidadao (ementario da STN). */
const ORIGENS_RECEITA: Record<string, string> = {
  '111': 'Impostos municipais (IPTU, ISS, ITBI...)',
  '112': 'Taxas municipais',
  '113': 'Contribuição de melhoria',
  '121': 'Contribuições sociais',
  '132': 'Rendimentos de aplicações financeiras',
  '136': 'Cessão de direitos',
  '161': 'Serviços prestados (água e esgoto e outros)',
  '171': 'Repasses da União (FPM, SUS, FNDE...)',
  '172': 'Repasses do Estado (ICMS, IPVA, SUS...)',
  '175': 'FUNDEB',
  '176': 'Transferências de convênios',
  '192': 'Indenizações e ressarcimentos',
  '199': 'Outras receitas correntes',
  '221': 'Venda de bens',
  '241': 'Repasses da União para obras e equipamentos',
  '242': 'Repasses do Estado para obras e equipamentos',
}

const TIPOS_DESPESA: Array<{ prefixos: string[]; rotulo: string }> = [
  { prefixos: ['3.1'], rotulo: 'Folha de pessoal e encargos' },
  { prefixos: ['3.3'], rotulo: 'Serviços, materiais e manutenção' },
  { prefixos: ['4.4', '4.5'], rotulo: 'Obras e equipamentos' },
  { prefixos: ['3.2', '4.6'], rotulo: 'Dívida (juros e parcelas)' },
]

/** Resumos dos cards da pagina inicial: para onde foi (e de onde veio) o dinheiro do exercicio. */
export async function getResumoCards(ano: number) {
  const [despesasWhere, receitasWhere, licitacoesWhere, contratosWhere] = await Promise.all([
    despesasVisiveis(), receitasVisiveis(), licitacoesVisiveis(), contratosVisiveis(),
  ])
  const despesaBase: Prisma.DespesaWhereInput = { exercicio: ano, AND: [despesasWhere] }
  const contratoBase: Prisma.ContratoWhereInput = { ano, status: 'vigente', AND: [contratosWhere] }

  const [
    despesaTotais, porElemento, porFuncao, porOrgao, fornecedores,
    receitaLinhas, receitaNiveis3,
    licPorModalidade, licPorStatus,
    contratoTotais, contratoPorOrgao, contratoFornecedores,
  ] = await Promise.all([
    prisma.despesa.aggregate({ where: despesaBase, _sum: { valorEmpenhado: true, valorLiquidado: true, valorPago: true }, _count: true }),
    prisma.despesa.groupBy({ by: ['elementoDespesa'], where: despesaBase, _sum: { valorEmpenhado: true } }),
    prisma.despesa.groupBy({ by: ['funcao'], where: despesaBase, _sum: { valorEmpenhado: true } }),
    prisma.despesa.groupBy({ by: ['orgaoNome'], where: despesaBase, _sum: { valorEmpenhado: true } }),
    // Fornecedores: fora a folha (no grupo 3.1 o "credor" sao os proprios servidores).
    prisma.despesa.groupBy({
      by: ['credorNome'],
      where: { ...despesaBase, credorNome: { not: null }, NOT: { elementoDespesa: { startsWith: '3.1' } } },
      _sum: { valorEmpenhado: true },
      _count: true,
      orderBy: { _sum: { valorEmpenhado: 'desc' } },
      take: 6,
    }),
    prisma.receita.findMany({
      where: { exercicio: ano, AND: [receitasWhere] },
      select: { codigoNatureza: true, naturezaReceita: true, valorArrecadado: true, valorPrevisto: true, payload: true },
    }),
    prisma.receita.findMany({ where: { exercicio: ano, nivel: 3 }, select: { codigoNatureza: true, naturezaReceita: true } }),
    prisma.licitacao.groupBy({ by: ['modalidade'], where: { ano, AND: [licitacoesWhere] }, _count: true }),
    prisma.licitacao.groupBy({ by: ['status'], where: { ano, AND: [licitacoesWhere] }, _count: true }),
    prisma.contrato.aggregate({ where: contratoBase, _sum: { valorAtual: true, valorInicial: true }, _count: true }),
    prisma.contrato.groupBy({ by: ['orgaoNome'], where: contratoBase, _sum: { valorAtual: true }, _count: true }),
    prisma.contrato.groupBy({
      by: ['contratadoNome'],
      where: contratoBase,
      _sum: { valorAtual: true },
      _count: true,
      orderBy: { _sum: { valorAtual: 'desc' } },
      take: 6,
    }),
  ])

  // Despesas por tipo (grupo da natureza: 3.1 pessoal, 3.3 custeio, 4.4 investimentos...).
  const porTipo = new Map<string, number>()
  for (const g of porElemento) {
    const tipo = TIPOS_DESPESA.find((t) => t.prefixos.some((p) => g.elementoDespesa?.startsWith(p)))?.rotulo ?? 'Outras despesas'
    porTipo.set(tipo, (porTipo.get(tipo) ?? 0) + (g._sum.valorEmpenhado ?? 0))
  }

  // Receitas por origem (3o nivel da natureza). Os mais comuns ganham nome simples; o resto usa o da contabilidade.
  const nomesOrigem = new Map<string, string>(Object.entries(ORIGENS_RECEITA))
  for (const n of receitaNiveis3) {
    const chave = n.codigoNatureza.slice(0, 3)
    if (!nomesOrigem.has(chave)) nomesOrigem.set(chave, capitalizar(n.naturezaReceita))
  }
  const origem = new Map<string, number>()
  const entidade = new Map<string, number>()
  let arrecadado = 0
  let previsto = 0
  for (const r of receitaLinhas) {
    arrecadado += r.valorArrecadado
    previsto += r.valorPrevisto
    const prefixo = r.codigoNatureza.slice(0, 3)
    const nome = prefixo.startsWith('9') ? 'Deduções para formar o FUNDEB' : nomesOrigem.get(prefixo) ?? 'Outras receitas'
    origem.set(nome, (origem.get(nome) ?? 0) + r.valorArrecadado)
    const empresa = (r.payload as Record<string, unknown> | null)?.EMPRESANOME
    const nomeEntidade = typeof empresa === 'string' && empresa.trim() ? capitalizar(empresa) : 'Prefeitura Municipal de Tefé'
    entidade.set(nomeEntidade, (entidade.get(nomeEntidade) ?? 0) + r.valorArrecadado)
  }
  const maioresReceitas = [...receitaLinhas]
    .sort((a, b) => b.valorArrecadado - a.valorArrecadado)
    .slice(0, 6)
    .map((r) => ({ rotulo: capitalizar(r.naturezaReceita), valor: r.valorArrecadado }))

  const deMapa = (mapa: Map<string, number>): ItemResumo[] => [...mapa].map(([rotulo, valor]) => ({ rotulo, valor }))
  const deducoes = deMapa(origem).filter((i) => i.valor < 0)

  return {
    ano,
    despesas: {
      empenhado: despesaTotais._sum.valorEmpenhado ?? 0,
      liquidado: despesaTotais._sum.valorLiquidado ?? 0,
      pago: despesaTotais._sum.valorPago ?? 0,
      empenhos: despesaTotais._count,
      porTipo: topComOutros(deMapa(porTipo), 5),
      porArea: topComOutros(porFuncao.map((g) => ({ rotulo: g.funcao ? capitalizar(g.funcao) : 'Não informada', valor: g._sum.valorEmpenhado ?? 0 })), 6, 'Outras áreas'),
      porOrgao: topComOutros(porOrgao.map((g) => ({ rotulo: g.orgaoNome ? capitalizar(g.orgaoNome) : 'Não informado', valor: g._sum.valorEmpenhado ?? 0 })), 6, 'Outros órgãos'),
      fornecedores: fornecedores.map((g) => ({ rotulo: capitalizar(g.credorNome ?? ''), valor: g._sum.valorEmpenhado ?? 0, quantidade: g._count })),
    },
    receitas: {
      arrecadado,
      previsto,
      porOrigem: [...topComOutros(deMapa(origem).filter((i) => i.valor > 0), 6, 'Outras receitas'), ...deducoes],
      porEntidade: topComOutros(deMapa(entidade), 5, 'Outras entidades'),
      maiores: maioresReceitas,
    },
    licitacoes: {
      total: licPorStatus.reduce((t, g) => t + g._count, 0),
      porModalidade: topComOutros(licPorModalidade.map((g) => ({ rotulo: capitalizar(g.modalidade || 'Não informada'), valor: g._count, quantidade: g._count })), 6, 'Outras modalidades'),
      porStatus: licPorStatus.map((g) => ({ rotulo: g.status, valor: g._count, quantidade: g._count })).sort((a, b) => b.valor - a.valor),
    },
    contratos: {
      total: contratoTotais._count,
      valor: contratoTotais._sum.valorAtual ?? contratoTotais._sum.valorInicial ?? 0,
      porOrgao: topComOutros(contratoPorOrgao.map((g) => ({ rotulo: g.orgaoNome ? capitalizar(g.orgaoNome) : 'Não informado', valor: g._sum.valorAtual ?? 0, quantidade: g._count })), 5, 'Outros órgãos'),
      fornecedores: contratoFornecedores.map((g) => ({ rotulo: capitalizar(g.contratadoNome), valor: g._sum.valorAtual ?? 0, quantidade: g._count })),
    },
  }
}

export type ResumoCards = Awaited<ReturnType<typeof getResumoCards>>

export async function getLatestDespesas(limit = 5, ano?: number) {
  return prisma.despesa.findMany({
    where: { exercicio: ano, AND: [await despesasVisiveis()] },
    orderBy: { dataEmpenho: 'desc' },
    take: limit,
    include: { orgao: false }
  })
}

export async function getLatestReceitas(limit = 5, ano?: number) {
  return prisma.receita.findMany({
    where: { exercicio: ano, AND: [await receitasVisiveis()] },
    take: limit,
    orderBy: { createdAt: 'desc' }
  })
}

export async function getLatestLicitacoes(limit = 5, ano?: number) {
  return prisma.licitacao.findMany({
    where: { ano, AND: [await licitacoesVisiveis()] },
    orderBy: { dataAbertura: 'desc' },
    take: limit
  })
}

export async function getLatestContratos(limit = 5) {
  return prisma.contrato.findMany({
    where: { status: 'vigente', AND: [await contratosVisiveis()] },
    orderBy: { dataInicioVigencia: 'desc' },
    take: limit
  })
}

// Receitas
export interface ReceitasFilters {
  exercicio?: number
  categoria?: string
  search?: string
  /** orcamentaria | uniao | estado (so dados da Fiorilli). */
  tipo?: string
  /** Codigo da fonte de recurso (ex.: 1.500.0000). */
  fonteRecurso?: string
  /** Origem: os dois primeiros digitos da natureza (ex.: 11 = impostos, 17 = transferencias). */
  origem?: string
  /** Faixa do valor arrecadado (ver FAIXAS_VALOR). */
  faixa?: string
  ordenar?: string
  ordem?: string
  fase?: 'previsto' | 'arrecadado' | 'excesso' | 'a_arrecadar'
}

export const RECEITAS_CAMPOS_ORDENACAO = ['codigoNatureza', 'naturezaReceita', 'categoriaEconomica', 'mes', 'valorPrevisto', 'valorArrecadado'] as const

export async function filtrosReceita(filters?: ReceitasFilters): Promise<Prisma.ReceitaWhereInput> {
  const year = filters?.exercicio || new Date().getFullYear()
  const AND: Prisma.ReceitaWhereInput[] = [await receitasVisiveis(filters?.tipo)]
  const where: Prisma.ReceitaWhereInput = { exercicio: year, AND }

  if (filters?.categoria) {
    where.categoriaEconomica = filters.categoria
  }

  if (filters?.fonteRecurso) AND.push({ fonteRecurso: filters.fonteRecurso })
  if (filters?.origem && /^\d{2}$/.test(filters.origem)) AND.push({ codigoNatureza: { startsWith: filters.origem } })
  const faixa = filtroFaixa(filters?.faixa)
  if (faixa) AND.push({ valorArrecadado: faixa })

  const busca = filtroTermos<Prisma.ReceitaWhereInput>(['naturezaReceita', 'codigoNatureza', 'fonteRecursoNome'], termosBusca(filters?.search))
  if (busca) AND.push(busca)

  if (filters?.fase === 'previsto') AND.push({ valorPrevisto: { gt: 0 } })
  if (filters?.fase === 'arrecadado') AND.push({ valorArrecadado: { gt: 0 } })
  if (filters?.fase === 'excesso') AND.push({ valorArrecadado: { gt: prisma.receita.fields.valorPrevisto } })
  if (filters?.fase === 'a_arrecadar') AND.push({ valorArrecadado: { lt: prisma.receita.fields.valorPrevisto } })

  return where
}

export async function getReceitas(filters?: ReceitasFilters) {
  return getEntityWithAnexos('receita', prisma.receita.findMany({
    where: await filtrosReceita(filters),
    orderBy: { exercicio: 'desc' }
  }))
}

export async function getReceitasPage(filters?: ReceitasFilters, paginationInput?: PaginationInput) {
  const where = await filtrosReceita(filters)
  const pagination = getPagination(paginationInput)
  const ordem = ordenacao(RECEITAS_CAMPOS_ORDENACAO, filters?.ordenar, filters?.ordem)

  const [receitas, total] = await Promise.all([
    getEntityWithAnexos('receita', prisma.receita.findMany({
      where,
      orderBy: ordem ? [ordem, { id: 'asc' }] : [{ exercicio: 'desc' }, { createdAt: 'desc' }],
      skip: pagination.skip,
      take: pagination.take,
    })),
    prisma.receita.count({ where }),
  ])

  return buildPaginatedResult(receitas, total, pagination.page, pagination.pageSize)
}

/** Totais do exercicio; com `filters`, os mesmos filtros da listagem (menos a fase). */
export async function getReceitasStats(exercicio?: number, filters?: Omit<ReceitasFilters, 'exercicio' | 'fase'>) {
  const year = exercicio || new Date().getFullYear()
  const receitas = await prisma.receita.aggregate({
    _sum: { valorPrevisto: true, valorArrecadado: true },
    where: await filtrosReceita({ ...filters, exercicio: year, fase: undefined })
  })
  const previsto = receitas._sum.valorPrevisto || 0
  const arrecadado = receitas._sum.valorArrecadado || 0
  const realizacao = previsto > 0 ? (arrecadado / previsto) * 100 : 0
  return { previsto, arrecadado, realizacao }
}

// Despesas
export interface DespesasFilters {
  exercicio?: number
  categoria?: string
  search?: string
  status?: string
  orgao?: string
  /** Nome ou CPF/CNPJ do credor. */
  credor?: string
  fonteRecurso?: string
  /** Mes do empenho (1 a 12). */
  mes?: number
  unidade?: string
  funcao?: string
  programa?: string
  modalidade?: string
  /** OR, ES, GL ou AN. */
  tipoEmpenho?: string
  /** Faixa do valor empenhado (ver FAIXAS_VALOR). */
  faixa?: string
  ordenar?: string
  ordem?: string
  fase?: 'empenhado' | 'liquidado' | 'pago' | 'a_liquidar' | 'liquidado_a_pagar'
}

export const DESPESAS_CAMPOS_ORDENACAO = ['dataEmpenho', 'valorEmpenhado', 'valorLiquidado', 'valorPago', 'credorNome', 'numeroEmpenho'] as const

export async function filtrosDespesa(filters?: DespesasFilters): Promise<Prisma.DespesaWhereInput> {
  const year = filters?.exercicio || new Date().getFullYear()
  const where: Prisma.DespesaWhereInput = { exercicio: year }
  const AND: Prisma.DespesaWhereInput[] = [await despesasVisiveis()]

  if (filters?.categoria) {
    where.elementoDespesaNome = filters.categoria
  }

  if (filters?.orgao) {
    where.orgaoNome = filters.orgao
  }

  if (filters?.fonteRecurso) {
    where.fonteRecurso = filters.fonteRecurso
  }

  if (filters?.credor) {
    AND.push({ OR: [{ credorNome: { contains: filters.credor } }, { credorCpfCnpj: { contains: filters.credor } }] })
  }

  if (filters?.mes && filters.mes >= 1 && filters.mes <= 12) {
    AND.push({ dataEmpenho: { gte: new Date(year, filters.mes - 1, 1), lt: new Date(year, filters.mes, 1) } })
  }
  if (filters?.unidade) AND.push({ unidadeNome: filters.unidade })
  if (filters?.funcao) AND.push({ funcao: filters.funcao })
  if (filters?.programa) AND.push({ programa: filters.programa })
  if (filters?.modalidade) AND.push({ modalidadeLicitacao: filters.modalidade })
  if (filters?.tipoEmpenho) AND.push({ tipoEmpenho: filters.tipoEmpenho })
  const faixa = filtroFaixa(filters?.faixa)
  if (faixa) AND.push({ valorEmpenhado: faixa })

  const busca = filtroTermos<Prisma.DespesaWhereInput>(['objeto', 'credorNome', 'numeroEmpenho'], termosBusca(filters?.search))
  if (busca) AND.push(busca)

  if (filters?.fase === 'empenhado') AND.push({ valorEmpenhado: { gt: 0 } })
  if (filters?.fase === 'liquidado') AND.push({ valorLiquidado: { gt: 0 } })
  if (filters?.fase === 'pago') AND.push({ valorPago: { gt: 0 } })
  if (filters?.fase === 'a_liquidar') {
    AND.push({ valorEmpenhado: { gt: prisma.despesa.fields.valorLiquidado } })
  }
  if (filters?.fase === 'liquidado_a_pagar') {
    AND.push({ valorLiquidado: { gt: prisma.despesa.fields.valorPago } })
  }

  where.AND = AND
  return where
}

export async function getDespesas(filters?: DespesasFilters) {
  const where = await filtrosDespesa(filters)

  return getEntityWithAnexos('despesa', prisma.despesa.findMany({
    where,
    orderBy: { dataEmpenho: 'desc' }
  }))
}

export async function getDespesasPage(filters?: DespesasFilters, paginationInput?: PaginationInput) {
  const where = await filtrosDespesa(filters)
  const pagination = getPagination(paginationInput)
  const ordem = ordenacao(DESPESAS_CAMPOS_ORDENACAO, filters?.ordenar, filters?.ordem) ?? { dataEmpenho: 'desc' }

  const [despesas, total] = await Promise.all([
    getEntityWithAnexos('despesa', prisma.despesa.findMany({
      where,
      orderBy: [ordem, { id: 'asc' }],
      skip: pagination.skip,
      take: pagination.take,
    })),
    prisma.despesa.count({ where }),
  ])

  return buildPaginatedResult(despesas, total, pagination.page, pagination.pageSize)
}

// Detalhes. `cache` evita consultar duas vezes na mesma requisicao (metadados e pagina).

function anexosDe(entidadeTipo: string, entidadeId: string) {
  return prisma.anexo.findMany({
    where: { entidadeTipo, entidadeId },
    select: { id: true, nomeArquivo: true, tamanho: true, tipoMime: true },
    orderBy: { nomeArquivo: 'asc' },
  })
}

export const getReceitaDetalhe = cache(async (id: string) => {
  const receita = await prisma.receita.findUnique({ where: { id } })
  if (!receita) return null
  const anexos = await anexosDe('receita', id)
  return { ...receita, anexos }
})

/**
 * Empenhos da Fiorilli de um processo licitatorio: o empenho guarda o numero do processo
 * (NUMLICIT, ex. "000060/25") no mesmo formato do numeroProcesso da licitacao.
 */
function empenhosDoProcesso(numeroProcesso: string | null) {
  if (!numeroProcesso) return Promise.resolve([])
  return prisma.despesa.findMany({
    where: { fonte: 'fiorilli', numeroLicitacao: numeroProcesso },
    select: {
      id: true, numeroEmpenho: true, exercicio: true, dataEmpenho: true, tipoMovimento: true,
      credorNome: true, valorEmpenhado: true, valorLiquidado: true, valorPago: true,
    },
    orderBy: [{ dataEmpenho: 'asc' }, { id: 'asc' }],
    take: 200,
  })
}

export const getDespesaDetalhe = cache(async (id: string) => {
  const despesa = await prisma.despesa.findUnique({ where: { id } })
  if (!despesa) return null
  const [anexos, licitacao] = await Promise.all([
    anexosDe('despesa', id),
    despesa.fonte === 'fiorilli' && despesa.numeroLicitacao
      ? prisma.licitacao.findFirst({ where: { fonte: 'fiorilli', numeroProcesso: despesa.numeroLicitacao }, select: { id: true } })
      : null,
  ])
  return { ...despesa, anexos, licitacaoId: licitacao?.id ?? null }
})

export const getLicitacaoDetalhe = cache(async (id: string) => {
  const licitacao = await prisma.licitacao.findUnique({
    where: { id },
    include: {
      contratos: {
        select: {
          id: true, numero: true, ano: true, contratadoNome: true, contratadoCnpj: true, status: true, objeto: true,
          valorInicial: true, valorAtual: true, dataInicioVigencia: true, dataFimVigencia: true,
        },
        orderBy: [{ dataInicioVigencia: 'asc' }, { id: 'asc' }],
      },
    },
  })
  if (!licitacao) return null
  const [anexos, empenhos] = await Promise.all([
    anexosDe('licitacao', id),
    licitacao.fonte === 'fiorilli' ? empenhosDoProcesso(licitacao.numeroProcesso) : [],
  ])
  return { ...licitacao, anexos, empenhos }
})

export const getContratoDetalhe = cache(async (id: string) => {
  const contrato = await prisma.contrato.findUnique({
    where: { id },
    include: { licitacao: { select: { id: true, numero: true, ano: true, numeroProcesso: true, modalidade: true, objeto: true } } },
  })
  if (!contrato) return null
  const [anexos, empenhos] = await Promise.all([
    anexosDe('contrato', id),
    contrato.fonte === 'fiorilli' ? empenhosDoProcesso(contrato.licitacaoNumero) : [],
  ])
  return { ...contrato, anexos, empenhos }
})

export const getDiariaDetalhe = cache(async (id: string) => {
  const diaria = await prisma.diaria.findUnique({ where: { id } })
  if (!diaria) return null
  // A chave do empenho e a mesma da carga de despesas: EMPRESA-exercicio-PKEMP.
  const payload = (diaria.payload ?? {}) as Record<string, string | null>
  const empenho = payload.PKEMP
    ? await prisma.despesa.findUnique({
        where: { fonte_idExternalRef: { fonte: 'fiorilli', idExternalRef: `${payload.EMPRESA ?? '1'}-${diaria.exercicio}-${payload.PKEMP}` } },
        select: { id: true, numeroEmpenho: true, exercicio: true, valorEmpenhado: true, valorPago: true, elementoDespesaNome: true },
      })
    : null
  return { ...diaria, empenho }
})

export const getServidorDetalhe = cache(async (id: string) => {
  const servidor = await prisma.servidor.findUnique({ where: { id } })
  if (!servidor) return null
  const anexos = await anexosDe('servidor', id)
  return { ...servidor, anexos }
})

export const getConvenioDetalhe = cache(async (id: string) => {
  const convenio = await prisma.convenio.findUnique({ where: { id } })
  if (!convenio) return null
  const anexos = await anexosDe('convenio', id)
  return { ...convenio, anexos }
})

export const getTransferenciaDetalhe = cache(async (id: string) => {
  return prisma.transferencia.findUnique({ where: { id } })
})

interface AttachmentData {
  id: string
  nomeArquivo: string
  urlArquivo: string
  tamanho: number | null
  tipoMime: string | null
}

async function getEntityWithAnexos<T extends { id: string }>(
  entity: 'contrato' | 'convenio' | 'licitacao' | 'receita' | 'servidor' | 'despesa',
  prismaQuery: Promise<T[]>
): Promise<Array<T & { anexos: AttachmentData[] }>> {
  const items = await prismaQuery
  const ids = items.map((item) => item.id)

  if (ids.length === 0) {
    return []
  }

  const anexos = await prisma.anexo.findMany({
    where: {
      entidadeTipo: entity,
      entidadeId: { in: ids }
    },
    select: {
      id: true,
      nomeArquivo: true,
      urlArquivo: true,
      tamanho: true,
      tipoMime: true,
      entidadeId: true,
    }
  })

  const anexosByEntity = new Map<string, AttachmentData[]>()
  for (const anexo of anexos) {
    const current = anexosByEntity.get(anexo.entidadeId) || []
    current.push({
      id: anexo.id,
      nomeArquivo: anexo.nomeArquivo,
      urlArquivo: anexo.urlArquivo,
      tamanho: anexo.tamanho,
      tipoMime: anexo.tipoMime,
    })
    anexosByEntity.set(anexo.entidadeId, current)
  }

  return items.map((item) => ({ ...item, anexos: anexosByEntity.get(item.id) || [] }))
}

/** Totais do exercicio; com `filters`, os mesmos filtros da listagem (orgao, credor, busca). */
export async function getDespesasStats(exercicio?: number, filters?: Omit<DespesasFilters, 'exercicio'>) {
  const year = exercicio || new Date().getFullYear()
  const despesas = await prisma.despesa.aggregate({
    _sum: { valorEmpenhado: true, valorLiquidado: true, valorPago: true },
    where: await filtrosDespesa({ ...filters, exercicio: year })
  })
  return {
    empenhado: despesas._sum.valorEmpenhado || 0,
    liquidado: despesas._sum.valorLiquidado || 0,
    pago: despesas._sum.valorPago || 0
  }
}

// Licitações
export interface LicitacoesFilters {
  ano?: number
  status?: string
  search?: string
  modalidade?: string
  ordenar?: string
  ordem?: string
}

export const LICITACOES_CAMPOS_ORDENACAO = ['dataAbertura', 'valorEstimado', 'numero', 'modalidade'] as const

export async function filtrosLicitacao(filters?: LicitacoesFilters): Promise<Prisma.LicitacaoWhereInput> {
  const year = filters?.ano || new Date().getFullYear()
  const where: Prisma.LicitacaoWhereInput = { ano: year, AND: [await licitacoesVisiveis()] }

  if (filters?.status) {
    where.status = filters.status
  }

  if (filters?.modalidade) {
    where.modalidade = filters.modalidade
  }

  const busca = filtroTermos<Prisma.LicitacaoWhereInput>(['objeto', 'numero', 'numeroProcesso'], termosBusca(filters?.search))
  if (busca) (where.AND as Prisma.LicitacaoWhereInput[]).push(busca)

  return where
}

export async function getLicitacoes(filters?: LicitacoesFilters) {
  return getEntityWithAnexos('licitacao', prisma.licitacao.findMany({
    where: await filtrosLicitacao(filters),
    orderBy: { dataAbertura: 'desc' }
  }))
}

export async function getLicitacoesPage(filters?: LicitacoesFilters, paginationInput?: PaginationInput) {
  const where = await filtrosLicitacao(filters)
  const pagination = getPagination(paginationInput)
  const ordem = ordenacao(LICITACOES_CAMPOS_ORDENACAO, filters?.ordenar, filters?.ordem) ?? { dataAbertura: 'desc' }

  const [licitacoes, total] = await Promise.all([
    getEntityWithAnexos('licitacao', prisma.licitacao.findMany({
      where,
      orderBy: [ordem, { id: 'asc' }],
      skip: pagination.skip,
      take: pagination.take,
    })),
    prisma.licitacao.count({ where }),
  ])

  return buildPaginatedResult(licitacoes, total, pagination.page, pagination.pageSize)
}

export async function getLicitacoesStats(ano?: number) {
  const year = ano || new Date().getFullYear()
  const where: Prisma.LicitacaoWhereInput = { ano: year, AND: [await licitacoesVisiveis()] }
  const total = await prisma.licitacao.count({ where })
  const porStatus = await prisma.licitacao.groupBy({
    by: ['status'],
    where,
    _count: true
  })
  return { total, porStatus }
}

// Contratos
export interface ContratosFilters {
  ano?: number
  status?: string
  search?: string
  tipo?: string
  /** Nome ou CNPJ do contratado. */
  fornecedor?: string
  modalidade?: string
  ordenar?: string
  ordem?: string
}

export const CONTRATOS_CAMPOS_ORDENACAO = ['dataInicioVigencia', 'dataFimVigencia', 'valorInicial', 'valorAtual', 'contratadoNome', 'numero'] as const

export async function filtrosContrato(filters?: ContratosFilters): Promise<Prisma.ContratoWhereInput> {
  const year = filters?.ano || new Date().getFullYear()
  const where: Prisma.ContratoWhereInput = { ano: year }
  const AND: Prisma.ContratoWhereInput[] = [await contratosVisiveis()]

  if (filters?.status) {
    where.status = filters.status
  }

  if (filters?.tipo) {
    where.tipoContrato = filters.tipo
  }

  if (filters?.modalidade) {
    where.modalidade = filters.modalidade
  }

  if (filters?.fornecedor) {
    AND.push({ OR: [{ contratadoNome: { contains: filters.fornecedor } }, { contratadoCnpj: { contains: filters.fornecedor } }] })
  }

  const busca = filtroTermos<Prisma.ContratoWhereInput>(['objeto', 'contratadoNome', 'numero'], termosBusca(filters?.search))
  if (busca) AND.push(busca)

  where.AND = AND
  return where
}

export async function getContratos(filters?: ContratosFilters) {
  return getEntityWithAnexos('contrato', prisma.contrato.findMany({
    where: await filtrosContrato(filters),
    orderBy: { dataInicioVigencia: 'desc' }
  }))
}

export async function getContratosPage(filters?: ContratosFilters, paginationInput?: PaginationInput) {
  const where = await filtrosContrato(filters)
  const pagination = getPagination(paginationInput)
  const ordem = ordenacao(CONTRATOS_CAMPOS_ORDENACAO, filters?.ordenar, filters?.ordem) ?? { dataInicioVigencia: 'desc' }

  const [contratos, total] = await Promise.all([
    getEntityWithAnexos('contrato', prisma.contrato.findMany({
      where,
      include: { licitacao: { select: { id: true, numero: true, ano: true, numeroProcesso: true, modalidade: true } } },
      orderBy: [ordem, { id: 'asc' }],
      skip: pagination.skip,
      take: pagination.take,
    })),
    prisma.contrato.count({ where }),
  ])

  return buildPaginatedResult(contratos, total, pagination.page, pagination.pageSize)
}

export async function getContratosStats(ano?: number) {
  const visiveis: Prisma.ContratoWhereInput = ano
    ? { ano, AND: [await contratosVisiveis()] }
    : await contratosVisiveis()
  const total = await prisma.contrato.count({ where: visiveis })
  const vigentes = await prisma.contrato.count({ where: { status: 'vigente', AND: [visiveis] } })
  const encerrados = await prisma.contrato.count({ where: { status: 'encerrado', AND: [visiveis] } })
  const valorTotal = await prisma.contrato.aggregate({
    _sum: { valorInicial: true },
    where: visiveis
  })
  return { total, vigentes, encerrados, valorTotal: valorTotal._sum.valorInicial || 0 }
}

/** O registro cru da API fica no banco para auditoria, mas nao vai nas respostas paginadas. */
function semPayload<T extends { payload: unknown }>(linhas: T[]): Array<Omit<T, 'payload'>> {
  return linhas.map((linha) => {
    const resto: Partial<T> = { ...linha }
    delete resto.payload
    return resto as Omit<T, 'payload'>
  })
}

// Diárias (somente Fiorilli)
export interface DiariasFilters {
  exercicio?: number
  orgao?: string
  /** Nome ou cargo do favorecido. */
  favorecido?: string
  search?: string
  ordenar?: string
  ordem?: string
}

export const DIARIAS_CAMPOS_ORDENACAO = ['data', 'valor', 'favorecido', 'quantidade'] as const

export function filtrosDiaria(filters?: DiariasFilters): Prisma.DiariaWhereInput {
  const where: Prisma.DiariaWhereInput = { exercicio: filters?.exercicio || new Date().getFullYear() }
  const AND: Prisma.DiariaWhereInput[] = []

  if (filters?.orgao) where.orgaoNome = filters.orgao
  if (filters?.favorecido) {
    AND.push({ OR: [{ favorecido: { contains: filters.favorecido } }, { cargo: { contains: filters.favorecido } }] })
  }
  const busca = filtroTermos<Prisma.DiariaWhereInput>(['descricao', 'favorecido'], termosBusca(filters?.search))
  if (busca) AND.push(busca)

  if (AND.length > 0) where.AND = AND
  return where
}

export async function getDiariasPage(filters?: DiariasFilters, paginationInput?: PaginationInput) {
  const where = filtrosDiaria(filters)
  const pagination = getPagination(paginationInput)
  const ordem = ordenacao(DIARIAS_CAMPOS_ORDENACAO, filters?.ordenar, filters?.ordem) ?? { data: 'desc' }

  const [diarias, total, soma] = await Promise.all([
    prisma.diaria.findMany({
      where,
      orderBy: [ordem, { id: 'asc' }],
      skip: pagination.skip,
      take: pagination.take,
    }).then(semPayload),
    prisma.diaria.count({ where }),
    prisma.diaria.aggregate({ where, _sum: { valor: true, quantidade: true }, _count: { quantidade: true } }),
  ])

  return {
    ...buildPaginatedResult(diarias, total, pagination.page, pagination.pageSize),
    // A API nem sempre informa a quantidade: comQuantidade diz em quantos pagamentos ela veio.
    totais: { valor: soma._sum.valor || 0, quantidade: soma._sum.quantidade || 0, comQuantidade: soma._count.quantidade },
  }
}

// Transferências entre entidades do município (somente Fiorilli)
export interface TransferenciasFilters {
  exercicio?: number
  mes?: number
  /** Nome ou CNPJ da entidade pagadora ou recebedora. */
  entidade?: string
  ordenar?: string
  ordem?: string
}

export const TRANSFERENCIAS_CAMPOS_ORDENACAO = ['data', 'valorRepasse', 'entidadePagadora', 'entidadeRecebedora'] as const

export function filtrosTransferencia(filters?: TransferenciasFilters): Prisma.TransferenciaWhereInput {
  const where: Prisma.TransferenciaWhereInput = { exercicio: filters?.exercicio || new Date().getFullYear() }

  if (filters?.mes) where.mes = filters.mes
  if (filters?.entidade) {
    where.OR = [
      { entidadePagadora: { contains: filters.entidade } },
      { entidadeRecebedora: { contains: filters.entidade } },
      { cnpjPagadora: { contains: filters.entidade } },
      { cnpjRecebedora: { contains: filters.entidade } },
    ]
  }

  return where
}

/** Total recebido por entidade no periodo filtrado, do maior para o menor. */
export async function getTransferenciasPorRecebedora(filters?: TransferenciasFilters) {
  const grupos = await prisma.transferencia.groupBy({
    by: ['entidadeRecebedora'],
    where: filtrosTransferencia(filters),
    _sum: { valorRepasse: true },
    _count: true,
    orderBy: { _sum: { valorRepasse: 'desc' } },
  })
  return grupos.map((g) => ({ entidade: g.entidadeRecebedora, valor: g._sum.valorRepasse || 0, lancamentos: g._count }))
}

export async function getTransferenciasPage(filters?: TransferenciasFilters, paginationInput?: PaginationInput) {
  const where = filtrosTransferencia(filters)
  const pagination = getPagination(paginationInput)
  const ordem = ordenacao(TRANSFERENCIAS_CAMPOS_ORDENACAO, filters?.ordenar, filters?.ordem) ?? { data: 'desc' }

  const [transferencias, total, soma] = await Promise.all([
    prisma.transferencia.findMany({
      where,
      orderBy: [ordem, { id: 'asc' }],
      skip: pagination.skip,
      take: pagination.take,
    }).then(semPayload),
    prisma.transferencia.count({ where }),
    prisma.transferencia.aggregate({ where, _sum: { valorRepasse: true, valorDevolucao: true } }),
  ])

  return {
    ...buildPaginatedResult(transferencias, total, pagination.page, pagination.pageSize),
    totais: { repasse: soma._sum.valorRepasse || 0, devolucao: soma._sum.valorDevolucao || 0 },
  }
}

// Servidores
export interface ServidoresFilters {
  anoReferencia?: number
  mesReferencia?: number
  vinculo?: string
  search?: string
  lotacao?: string
  orgao?: string
  cargo?: string
  ordenar?: string
  ordem?: string
}

export const SERVIDORES_CAMPOS_ORDENACAO = ['nome', 'cargo', 'lotacao', 'vinculo', 'mesReferencia', 'remuneracaoBruta', 'remuneracaoLiquida'] as const

export function filtrosServidor(filters?: ServidoresFilters): Prisma.ServidorWhereInput {
  const where: Prisma.ServidorWhereInput = {
    anoReferencia: filters?.anoReferencia || new Date().getFullYear(),
  }
  const AND: Prisma.ServidorWhereInput[] = []

  if (filters?.mesReferencia) where.mesReferencia = filters.mesReferencia
  if (filters?.lotacao) {
    AND.push({ lotacao: filters.lotacao })
  }
  if (filters?.orgao) AND.push({ orgaoNome: filters.orgao })
  if (filters?.cargo) AND.push({ cargo: { contains: filters.cargo } })
  if (filters?.vinculo) AND.push(filtroVinculo(filters.vinculo))
  const busca = filtroTermos<Prisma.ServidorWhereInput>(CAMPOS_BUSCA_SERVIDOR, termosBusca(filters?.search), sinonimosVinculo)
  if (busca) AND.push(busca)
  if (AND.length > 0) where.AND = AND
  return where
}

/** Campos do cadastro pesquisados pela busca livre de servidores (secretaria = orgaoNome). */
const CAMPOS_BUSCA_SERVIDOR = ['nome', 'matricula', 'cargo', 'funcao', 'lotacao', 'orgaoNome', 'vinculo'] as const

export async function getServidores(filters?: ServidoresFilters) {
  return getEntityWithAnexos('servidor', prisma.servidor.findMany({
    where: filtrosServidor(filters),
    orderBy: { nome: 'asc' }
  }))
}

export async function getServidoresPage(filters?: ServidoresFilters, paginationInput?: PaginationInput) {
  const where = filtrosServidor(filters)
  const pagination = getPagination(paginationInput)
  const ordem = ordenacao(SERVIDORES_CAMPOS_ORDENACAO, filters?.ordenar, filters?.ordem) ?? { nome: 'asc' as const }

  const [servidores, total] = await Promise.all([
    getEntityWithAnexos('servidor', prisma.servidor.findMany({
      where,
      orderBy: [ordem, { id: 'asc' }],
      skip: pagination.skip,
      take: pagination.take,
    })),
    prisma.servidor.count({ where }),
  ])

  return buildPaginatedResult(servidores, total, pagination.page, pagination.pageSize)
}

export async function getGlobalSearch(query: string, ano?: number) {
  const termos = termosBusca(query)
  const vazio = { despesas: 0, receitas: 0, licitacoes: 0, contratos: 0, servidores: 0 }
  if (termos.length === 0) return { atalhos: [], despesas: [], receitas: [], licitacoes: [], contratos: [], servidores: [], totais: vazio }

  const sufixoAno = ano ? `?ano=${ano}` : ''
  const modulos = [
    { id: 'despesas', titulo: 'Despesas públicas', descricao: 'Empenhos, liquidações, pagamentos, credores e órgãos', href: `/despesas${sufixoAno}`, termos: ['despesa', 'despesas', 'empenho', 'pagamento', 'gasto'] },
    { id: 'receitas', titulo: 'Receitas públicas', descricao: 'Previsão, arrecadação, natureza e fonte de recursos', href: `/receitas${sufixoAno}`, termos: ['receita', 'receitas', 'arrecadacao'] },
    { id: 'licitacoes', titulo: 'Licitações', descricao: 'Processos, modalidades, objetos, situação e valores', href: `/licitacoes${sufixoAno}`, termos: ['licitacao', 'licitacoes', 'processo licitatorio', 'pregao', 'dispensa'] },
    { id: 'contratos', titulo: 'Contratos', descricao: 'Contratados, objetos, vigências e valores', href: `/contratos${sufixoAno}`, termos: ['contrato', 'contratos', 'contratado', 'fornecedor'] },
    { id: 'servidores', titulo: 'Servidores públicos', descricao: 'Nome, matrícula, cargo, função, lotação e remuneração', href: `/servidores${sufixoAno}`, termos: ['servidor', 'servidores', 'funcionario', 'cargo', 'lotacao', 'salario', 'folha'] },
    { id: 'convenios', titulo: 'Convênios', descricao: 'Convênios, concedentes, objetos e repasses', href: `/convenios${sufixoAno}`, termos: ['convenio', 'convenios', 'concedente'] },
    { id: 'diarias', titulo: 'Diárias', descricao: 'Favorecidos, viagens, empenhos e valores', href: `/diarias${sufixoAno}`, termos: ['diaria', 'diarias', 'viagem'] },
    { id: 'transferencias', titulo: 'Transferências', descricao: 'Repasses entre entidades municipais', href: `/transferencias${sufixoAno}`, termos: ['transferencia', 'transferencias', 'repasse'] },
    { id: 'esic', titulo: 'Acesso à Informação (e-SIC)', descricao: 'Solicite e acompanhe informações públicas', href: '/esic', termos: ['esic', 'e-sic', 'acesso a informacao', 'lai', 'pedido de informacao'] },
    { id: 'dados-abertos', titulo: 'Dados Abertos', descricao: 'Bases públicas em CSV, JSON e API', href: '/dados-abertos', termos: ['dados abertos', 'csv', 'json', 'api'] },
  ]
  // Atalho aparece se algum termo (3+ letras) for parte de uma palavra-chave da área, ou vice-versa.
  const termosAtalho = [normalizarTexto(query), ...termos.map(normalizarTexto)].filter((termo) => termo.length >= 3)
  const atalhos = modulos.filter((modulo) => modulo.termos.some((chave) => termosAtalho.some((termo) => chave.includes(termo) || termo.includes(chave))))

  const [despesasWhere, receitasWhere, licitacoesWhere, contratosWhere] = await Promise.all([
    despesasVisiveis(), receitasVisiveis(), licitacoesVisiveis(), contratosVisiveis(),
  ])

  const onde = {
    despesa: { exercicio: ano, AND: [despesasWhere, filtroTermos<Prisma.DespesaWhereInput>(['credorNome', 'credorCpfCnpj', 'objeto', 'historico', 'numeroEmpenho', 'orgaoNome', 'unidadeNome', 'elementoDespesaNome', 'funcao', 'programa', 'acao', 'fonteRecursoNome'], termos)!] } satisfies Prisma.DespesaWhereInput,
    receita: { exercicio: ano, AND: [receitasWhere, filtroTermos<Prisma.ReceitaWhereInput>(['naturezaReceita', 'codigoNatureza', 'categoriaEconomica', 'fonteRecurso', 'fonteRecursoNome', 'tipoReceita'], termos)!] } satisfies Prisma.ReceitaWhereInput,
    licitacao: { ano, AND: [licitacoesWhere, filtroTermos<Prisma.LicitacaoWhereInput>(['objeto', 'objetoResumido', 'numero', 'numeroProcesso', 'numeroEdital', 'modalidade', 'status', 'orgaoNome', 'criterioJulgamento', 'justificativa'], termos)!] } satisfies Prisma.LicitacaoWhereInput,
    contrato: { ano, AND: [contratosWhere, filtroTermos<Prisma.ContratoWhereInput>(['objeto', 'objetoResumido', 'contratadoNome', 'numero', 'contratadoCnpj', 'orgaoNome', 'gestorNome', 'fiscalNome', 'modalidade', 'status'], termos)!] } satisfies Prisma.ContratoWhereInput,
    servidor: { anoReferencia: ano, ...(await competenciaRecenteServidores(ano)), AND: [filtroTermos<Prisma.ServidorWhereInput>(CAMPOS_BUSCA_SERVIDOR, termos, sinonimosVinculo)!] } satisfies Prisma.ServidorWhereInput,
  }

  const [despesas, receitas, licitacoes, contratos, servidores, totais] = await Promise.all([
    prisma.despesa.findMany({ where: onde.despesa, orderBy: { dataEmpenho: 'desc' }, take: 5 }),
    prisma.receita.findMany({ where: onde.receita, take: 5 }),
    prisma.licitacao.findMany({ where: onde.licitacao, orderBy: { dataAbertura: 'desc' }, take: 5 }),
    prisma.contrato.findMany({ where: onde.contrato, orderBy: { dataInicioVigencia: 'desc' }, take: 5 }),
    prisma.servidor.findMany({ where: onde.servidor, orderBy: { nome: 'asc' }, take: 5 }),
    Promise.all([
      prisma.despesa.count({ where: onde.despesa }),
      prisma.receita.count({ where: onde.receita }),
      prisma.licitacao.count({ where: onde.licitacao }),
      prisma.contrato.count({ where: onde.contrato }),
      prisma.servidor.count({ where: onde.servidor }),
    ]).then(([despesas, receitas, licitacoes, contratos, servidores]) => ({ despesas, receitas, licitacoes, contratos, servidores })),
  ])

  return { atalhos, despesas, receitas, licitacoes, contratos, servidores, totais }
}

/**
 * A folha se repete todo mês. Na busca global, os servidores vêm só da competência mais recente
 * (do ano pedido, se houver), para não listar a mesma pessoa uma vez por mês.
 */
async function competenciaRecenteServidores(ano?: number): Promise<Prisma.ServidorWhereInput> {
  const recente = await prisma.servidor.findFirst({
    where: { anoReferencia: ano ?? { not: null }, mesReferencia: { not: null } },
    orderBy: [{ anoReferencia: 'desc' }, { mesReferencia: 'desc' }],
    select: { anoReferencia: true, mesReferencia: true },
  })
  return recente ? { anoReferencia: recente.anoReferencia, mesReferencia: recente.mesReferencia } : {}
}

export async function getServidoresCompetencias() {
  return prisma.servidor.groupBy({
    by: ['anoReferencia', 'mesReferencia'],
    where: { anoReferencia: { not: null }, mesReferencia: { not: null } },
    _count: true,
    orderBy: [{ anoReferencia: 'desc' }, { mesReferencia: 'desc' }],
  })
}

export async function getServidoresOpcoesFiltros(anoReferencia: number, mesReferencia: number) {
  const where: Prisma.ServidorWhereInput = { anoReferencia, mesReferencia }
  const [orgaos, lotacoes, cargos, vinculos] = await Promise.all([
    prisma.servidor.groupBy({ by: ['orgaoNome'], where: { ...where, orgaoNome: { not: null } }, orderBy: { orgaoNome: 'asc' } }),
    prisma.servidor.groupBy({ by: ['lotacao'], where: { ...where, lotacao: { not: null } }, orderBy: { lotacao: 'asc' } }),
    prisma.servidor.groupBy({ by: ['cargo'], where: { ...where, cargo: { not: '' } }, orderBy: { cargo: 'asc' } }),
    prisma.servidor.groupBy({ by: ['vinculo'], where, _count: true }),
  ])
  const unicos = (valores: Array<string | null>) => {
    const vistos = new Set<string>()
    return valores.filter((valor): valor is string => {
      if (!valor?.trim()) return false
      const chave = normalizarTexto(valor)
      if (vistos.has(chave)) return false
      vistos.add(chave)
      return true
    })
  }
  return {
    orgaos: unicos(orgaos.map((item) => item.orgaoNome)),
    lotacoes: unicos(lotacoes.map((item) => item.lotacao)),
    cargos: unicos(cargos.map((item) => item.cargo)),
    vinculos: opcoesVinculo(vinculos.map((item) => ({ vinculo: item.vinculo, total: item._count }))),
  }
}

/** Categorias de vínculo presentes na competência, da mais numerosa para a menor. */
function opcoesVinculo(linhas: Array<{ vinculo: string; total: number }>) {
  const totais = new Map<string, { label: string; total: number }>()
  for (const { vinculo, total } of linhas) {
    const categoria = categoriaVinculo(vinculo)
    // Vínculo fora das categorias conhecidas vira opção própria, filtrada pelo texto exato.
    const valor = categoria === 'outro' ? vinculo : categoria
    const label = categoria === 'outro' ? vinculo.charAt(0).toLocaleUpperCase('pt-BR') + vinculo.slice(1) : VINCULOS[categoria].label
    const atual = totais.get(valor)
    totais.set(valor, { label, total: (atual?.total ?? 0) + total })
  }
  return [...totais].sort((a, b) => b[1].total - a[1].total).map(([value, { label, total }]) => ({ value, label, total }))
}

export interface ServidoresDashboard {
  total: number
  totalRemuneracao: number
  totalLiquido: number
  totalBase: number
  totalGratificacoes: number
  totalAdicionais: number
  totalIndenizacoes: number
  totalDescontos: number
  mediaBruta: number
  medianaBruta: number
  porSecretaria: Array<{ nome: string; total: number; servidores: number }>
  porLotacao: Array<{ nome: string; total: number; servidores: number }>
  porCargo: Array<{ nome: string; total: number; servidores: number }>
  porVinculo: Array<{ nome: string; total: number; servidores: number }>
  faixasSalariais: Array<{ nome: string; servidores: number; percentual: number }>
  maioresRemuneracoes: Array<{ id: string; nome: string; cargo: string; lotacao: string | null; valor: number }>
  maioresGratificacoes: Array<{ id: string; nome: string; cargo: string; lotacao: string | null; valor: number }>
  maioresAumentos: Array<{ id: string; nome: string; cargo: string; lotacao: string | null; valor: number; valorAnterior: number; valorAtual: number; referenciaAnterior: string; referenciaAtual: string }>
}

export async function getServidoresDashboard(filters?: ServidoresFilters): Promise<ServidoresDashboard> {
  const where = filtrosServidor(filters)
  const [totais, secretarias, lotacoes, cargos, vinculos, maiores, gratificacoes, valores] = await Promise.all([
    prisma.servidor.aggregate({
      where,
      _count: true,
      _sum: {
        remuneracaoBruta: true, remuneracaoLiquida: true, remuneracaoBase: true,
        gratificacoes: true, adicionais: true, indenizacoes: true,
        impostoRenda: true, previdencia: true, outrosDescontos: true,
      },
      _avg: { remuneracaoBruta: true },
    }),
    prisma.servidor.groupBy({ by: ['orgaoNome'], where, _sum: { remuneracaoBruta: true }, _count: true, orderBy: { _sum: { remuneracaoBruta: 'desc' } }, take: 12 }),
    prisma.servidor.groupBy({ by: ['lotacao'], where, _sum: { remuneracaoBruta: true }, _count: true, orderBy: { _sum: { remuneracaoBruta: 'desc' } }, take: 12 }),
    prisma.servidor.groupBy({ by: ['cargo'], where, _sum: { remuneracaoBruta: true }, _count: true, orderBy: { _sum: { remuneracaoBruta: 'desc' } }, take: 12 }),
    prisma.servidor.groupBy({ by: ['vinculo'], where, _sum: { remuneracaoBruta: true }, _count: true, orderBy: { _sum: { remuneracaoBruta: 'desc' } }, take: 12 }),
    prisma.servidor.findMany({ where, orderBy: { remuneracaoBruta: 'desc' }, take: 8, select: { id: true, nome: true, cargo: true, lotacao: true, remuneracaoBruta: true } }),
    prisma.servidor.findMany({ where: { AND: [where, { gratificacoes: { gt: 0 } }] }, orderBy: { gratificacoes: 'desc' }, take: 8, select: { id: true, nome: true, cargo: true, lotacao: true, gratificacoes: true } }),
    prisma.servidor.findMany({ where: { AND: [where, { remuneracaoBruta: { not: null } }] }, orderBy: { remuneracaoBruta: 'asc' }, select: { remuneracaoBruta: true } }),
  ])

  const lista = valores.map((item) => item.remuneracaoBruta || 0)
  const meio = Math.floor(lista.length / 2)
  const mediana = lista.length === 0 ? 0 : lista.length % 2 ? lista[meio] : (lista[meio - 1] + lista[meio]) / 2
  const descontos = (totais._sum.impostoRenda || 0) + (totais._sum.previdencia || 0) + (totais._sum.outrosDescontos || 0)
  const faixas = [
    { nome: 'Abaixo de R$ 2 mil', minimo: 0, maximo: 2_000 },
    { nome: 'R$ 2 mil a R$ 4 mil', minimo: 2_000, maximo: 4_000 },
    { nome: 'R$ 4 mil a R$ 8 mil', minimo: 4_000, maximo: 8_000 },
    { nome: 'R$ 8 mil a R$ 15 mil', minimo: 8_000, maximo: 15_000 },
    { nome: 'Acima de R$ 15 mil', minimo: 15_000, maximo: Number.POSITIVE_INFINITY },
  ].map((faixa, indice, todas) => {
    const servidores = lista.filter((valor) => valor >= faixa.minimo && (indice === todas.length - 1 ? valor <= faixa.maximo : valor < faixa.maximo)).length
    return { nome: faixa.nome, servidores, percentual: lista.length ? servidores / lista.length * 100 : 0 }
  })
  const grupos = <T extends { _sum: { remuneracaoBruta: number | null }; _count: number }>(itens: T[], nome: (item: T) => string | null) =>
    itens.map((item) => ({ nome: nome(item) || 'Não informado', total: item._sum.remuneracaoBruta || 0, servidores: item._count }))

  let maioresAumentos: ServidoresDashboard['maioresAumentos'] = []
  if (filters?.anoReferencia && filters.mesReferencia) {
    const anterior = filters.mesReferencia === 1
      ? { ano: filters.anoReferencia - 1, mes: 12 }
      : { ano: filters.anoReferencia, mes: filters.mesReferencia - 1 }
    const campos = { id: true, nome: true, matricula: true, cargo: true, lotacao: true, remuneracaoBruta: true } as const
    const [atuais, anteriores] = await Promise.all([
      prisma.servidor.findMany({ where, select: campos }),
      prisma.servidor.findMany({ where: filtrosServidor({ ...filters, anoReferencia: anterior.ano, mesReferencia: anterior.mes }), select: campos }),
    ])
    const porMatricula = new Map(anteriores.filter((item) => item.matricula).map((item) => [item.matricula, item]))
    maioresAumentos = atuais.flatMap((item) => {
      const registroAnterior = item.matricula ? porMatricula.get(item.matricula) : undefined
      const valorAtual = item.remuneracaoBruta || 0
      const valorAnterior = registroAnterior?.remuneracaoBruta || 0
      const valor = valorAtual - valorAnterior
      return registroAnterior && valor > 0 ? [{ id: item.id, nome: item.nome, cargo: item.cargo, lotacao: item.lotacao, valor, valorAnterior, valorAtual, referenciaAnterior: `${String(anterior.mes).padStart(2, '0')}/${anterior.ano}`, referenciaAtual: `${String(filters.mesReferencia).padStart(2, '0')}/${filters.anoReferencia}` }] : []
    }).sort((a, b) => b.valor - a.valor).slice(0, 7)
  }

  return {
    total: totais._count,
    totalRemuneracao: totais._sum.remuneracaoBruta || 0,
    totalLiquido: totais._sum.remuneracaoLiquida || 0,
    totalBase: totais._sum.remuneracaoBase || 0,
    totalGratificacoes: totais._sum.gratificacoes || 0,
    totalAdicionais: totais._sum.adicionais || 0,
    totalIndenizacoes: totais._sum.indenizacoes || 0,
    totalDescontos: descontos,
    mediaBruta: totais._avg.remuneracaoBruta || 0,
    medianaBruta: mediana,
    porSecretaria: grupos(secretarias, (item) => item.orgaoNome),
    porLotacao: grupos(lotacoes, (item) => item.lotacao),
    porCargo: grupos(cargos, (item) => item.cargo),
    porVinculo: grupos(vinculos, (item) => item.vinculo),
    faixasSalariais: faixas,
    maioresRemuneracoes: maiores.map((item) => ({ ...item, valor: item.remuneracaoBruta || 0 })),
    maioresGratificacoes: gratificacoes.map((item) => ({ ...item, valor: item.gratificacoes || 0 })),
    maioresAumentos,
  }
}

export type TipoRankingServidor = 'remuneracao' | 'gratificacao' | 'orgao' | 'lotacao' | 'cargo' | 'vinculo'

export async function getServidoresRankingDetalhes(filters: ServidoresFilters, tipo: TipoRankingServidor, valor?: string, limite = 100, maximo = 100) {
  const base = filtrosServidor(filters)
  const recorte: Prisma.ServidorWhereInput = tipo === 'orgao' && valor
    ? { orgaoNome: valor }
    : tipo === 'cargo' && valor
      ? { cargo: valor }
      : tipo === 'lotacao' && valor
        ? { lotacao: valor }
      : tipo === 'vinculo' && valor
        ? { vinculo: valor }
        : tipo === 'gratificacao'
          ? { gratificacoes: { gt: 0 } }
          : {}
  const where: Prisma.ServidorWhereInput = { AND: [base, recorte] }
  const orderBy: Prisma.ServidorOrderByWithRelationInput = tipo === 'gratificacao'
    ? { gratificacoes: 'desc' }
    : { remuneracaoBruta: 'desc' }
  const take = Math.min(Math.max(limite, 1), maximo)
  const [servidores, total] = await Promise.all([
    prisma.servidor.findMany({
      where,
      orderBy: [orderBy, { nome: 'asc' }],
      take,
      select: {
        id: true, nome: true, matricula: true, cargo: true, lotacao: true, orgaoNome: true, vinculo: true,
        remuneracaoBruta: true, remuneracaoLiquida: true, gratificacoes: true,
      },
    }),
    prisma.servidor.count({ where }),
  ])
  return { servidores, total, exibidos: servidores.length }
}

export async function getServidoresStats(anoReferencia?: number, mesReferencia?: number) {
  const dashboard = await getServidoresDashboard({ anoReferencia, mesReferencia })
  return { total: dashboard.total, totalRemuneracao: dashboard.totalRemuneracao }
}

// Convênios
export interface ConveniosFilters {
  ano?: number
  status?: string
  search?: string
  tipo?: string
}

export async function getConvenios(filters?: ConveniosFilters) {
  const year = filters?.ano || new Date().getFullYear()
  const where: Prisma.ConvenioWhereInput = { ano: year }
  
  if (filters?.status) {
    where.status = filters.status
  }
  
  if (filters?.tipo) {
    where.tipo = filters.tipo
  }
  
  if (filters?.search) {
    where.OR = [
      { objeto: { contains: filters.search } },
      { concedente: { contains: filters.search } },
      { numero: { contains: filters.search } }
    ]
  }
  
  return getEntityWithAnexos('convenio', prisma.convenio.findMany({
    where,
    orderBy: { dataInicioVigencia: 'desc' }
  }))
}

export async function getConveniosPage(filters?: ConveniosFilters, paginationInput?: PaginationInput) {
  const year = filters?.ano || new Date().getFullYear()
  const where: Prisma.ConvenioWhereInput = { ano: year }
  const pagination = getPagination(paginationInput)

  if (filters?.status) {
    where.status = filters.status
  }

  if (filters?.tipo) {
    where.tipo = filters.tipo
  }

  if (filters?.search) {
    where.OR = [
      { objeto: { contains: filters.search } },
      { concedente: { contains: filters.search } },
      { numero: { contains: filters.search } }
    ]
  }

  const [convenios, total] = await Promise.all([
    getEntityWithAnexos('convenio', prisma.convenio.findMany({
      where,
      orderBy: { dataInicioVigencia: 'desc' },
      skip: pagination.skip,
      take: pagination.take,
    })),
    prisma.convenio.count({ where }),
  ])

  return buildPaginatedResult(convenios, total, pagination.page, pagination.pageSize)
}

export async function getConveniosStats(ano?: number) {
  const year = ano || new Date().getFullYear()
  const [total, emExecucao, valorTotal] = await Promise.all([
    prisma.convenio.count({ where: { ano: year } }),
    prisma.convenio.count({ where: { ano: year, status: 'em_execucao' } }),
    prisma.convenio.aggregate({ _sum: { valorTotal: true }, where: { ano: year } }),
  ])
  return { total, emExecucao, valorTotal: valorTotal._sum.valorTotal || 0 }
}

// Datasets
export async function getDatasets() {
  return prisma.dataset.findMany({
    where: { ativo: true },
    orderBy: { nome: 'asc' }
  })
}

// Dynamic filter options - anos disponíveis com dados
export async function getAvailableYears(table: 'receitas' | 'despesas' | 'licitacoes' | 'contratos' | 'servidores' | 'convenios') {
  const currentYear = new Date().getFullYear()
  
  switch (table) {
    case 'receitas':
      const receitasYears = await prisma.receita.groupBy({
        by: ['exercicio'],
        orderBy: { exercicio: 'desc' },
        take: 10
      })
      return receitasYears.map(r => r.exercicio)
    
    case 'despesas':
      const despesasYears = await prisma.despesa.groupBy({
        by: ['exercicio'],
        orderBy: { exercicio: 'desc' },
        take: 10
      })
      return despesasYears.map(d => d.exercicio)
    
    case 'licitacoes':
      const licitacoesYears = await prisma.licitacao.groupBy({
        by: ['ano'],
        orderBy: { ano: 'desc' },
        take: 10
      })
      return licitacoesYears.map(l => l.ano)
    
    case 'contratos':
      const contratosYears = await prisma.contrato.groupBy({
        by: ['ano'],
        orderBy: { ano: 'desc' },
        take: 10
      })
      return contratosYears.map(c => c.ano)
    
    case 'servidores':
      const servidoresYears = await prisma.servidor.groupBy({
        by: ['anoReferencia'],
        orderBy: { anoReferencia: 'desc' },
        take: 10
      })
      return servidoresYears.map(s => s.anoReferencia)
    
    case 'convenios':
      const conveniosYears = await prisma.convenio.groupBy({
        by: ['ano'],
        orderBy: { ano: 'desc' },
        take: 10
      })
      return conveniosYears.map(c => c.ano)
    
    default:
      return [currentYear]
  }
}

/** União dos exercícios que possuem algum dado pesquisável no portal. */
export async function getGlobalAvailableYears(): Promise<number[]> {
  const tabelas = ['receitas', 'despesas', 'licitacoes', 'contratos', 'servidores', 'convenios'] as const
  const listas = await Promise.all(tabelas.map((tabela) => getAvailableYears(tabela)))
  const anos = listas.flat().filter((ano): ano is number => typeof ano === 'number')
  return [...new Set(anos)].sort((a, b) => b - a)
}

// Dynamic filter options - categorias/status/modalidades disponíveis
export async function getDynamicOptions(
  table: 'receitas' | 'despesas' | 'licitacoes' | 'contratos' | 'servidores' | 'convenios',
  type: 'categoria' | 'status' | 'modalidade' | 'tipo' | 'vinculo',
  ano?: number
) {
  const currentYear = new Date().getFullYear()
  const year = ano || currentYear
  
  switch (table) {
    case 'receitas': {
      if (type === 'categoria') {
        const cats = await prisma.receita.groupBy({
          by: ['categoriaEconomica'],
          where: { exercicio: year },
          orderBy: { categoriaEconomica: 'asc' }
        })
        return cats.filter(c => c.categoriaEconomica).map(c => ({ value: c.categoriaEconomica!, label: c.categoriaEconomica! }))
      }
      break
    }
    
    case 'despesas': {
      // Despesas don't have categoria in schema - return empty
      return []
    }
    
    case 'licitacoes': {
      if (type === 'modalidade') {
        const mods = await prisma.licitacao.groupBy({
          by: ['modalidade'],
          where: { ano: year },
          orderBy: { modalidade: 'asc' }
        })
        return mods.filter(m => m.modalidade).map(m => ({ value: m.modalidade!, label: m.modalidade! }))
      }
      if (type === 'status') {
        const stats = await prisma.licitacao.groupBy({
          by: ['status'],
          where: { ano: year },
          orderBy: { status: 'asc' }
        })
        return stats.filter(s => s.status).map(s => ({ value: s.status!, label: s.status!.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) }))
      }
      break
    }
    
    case 'contratos': {
      if (type === 'tipo') {
        const tipos = await prisma.contrato.groupBy({
          by: ['tipoContrato'],
          where: { ano: year },
          orderBy: { tipoContrato: 'asc' }
        })
        return tipos.filter(t => t.tipoContrato).map(t => ({ value: t.tipoContrato!, label: t.tipoContrato! }))
      }
      if (type === 'status') {
        const stats = await prisma.contrato.groupBy({
          by: ['status'],
          where: { ano: year },
          orderBy: { status: 'asc' }
        })
        return stats.filter(s => s.status).map(s => ({ value: s.status!, label: s.status!.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) }))
      }
      break
    }
    
    case 'servidores': {
      if (type === 'vinculo') {
        const vinculos = await prisma.servidor.groupBy({
          by: ['vinculo'],
          where: { anoReferencia: year },
          orderBy: { vinculo: 'asc' }
        })
        return vinculos.filter(v => v.vinculo).map(v => ({ value: v.vinculo!, label: v.vinculo!.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) }))
      }
      break
    }
    
    case 'convenios': {
      if (type === 'tipo') {
        const tipos = await prisma.convenio.groupBy({
          by: ['tipo'],
          where: { ano: year },
          orderBy: { tipo: 'asc' }
        })
        return tipos.filter(t => t.tipo).map(t => ({ value: t.tipo!, label: t.tipo! }))
      }
      if (type === 'status') {
        const stats = await prisma.convenio.groupBy({
          by: ['status'],
          where: { ano: year },
          orderBy: { status: 'asc' }
        })
        return stats.filter(s => s.status).map(s => ({ value: s.status!, label: s.status!.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) }))
      }
      break
    }
  }
  
  return []
}
