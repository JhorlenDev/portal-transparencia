import type { Prisma } from '@prisma/client'
import { gravarEscopo, type Linha } from '@/lib/fiorilli/persistencia'
import { anoAtualManaus } from '@/lib/fiorilli/parse'
import { chamarSip, SipApiError, type OpcoesSip } from './client'
import { getSipConfig } from './config'

export const FONTE_SIP = 'sip'
const TIPO_FOLHA_MENSAL = '1'
const TAMANHO_PAGINA = 200

interface TrabalhadorSip {
  registro?: string
  matricula?: number
  contrato?: number
  nome?: string
  dataAdmissao?: string
  vinculoNome?: string
  cargoAtualNome?: string
  divisaoNome?: string
  subdivisaoNome?: string
  unidadeNome?: string
  localTrabalhoNome?: string
  jornadaNome?: string
  salarioAtualValor?: number
}

interface ListaTrabalhadoresSip { trabalhadores?: TrabalhadorSip[] }
interface EventoSip { nome?: string; provento?: number; desconto?: number }
interface HoleriteSip {
  horasSemanal?: number
  bases?: {
    totalProventos?: number
    totalDescontos?: number
    liquido?: number
    valorsalario?: number
    cargoAtualNome?: string
    divisaoNome?: string
    subdivisaoNome?: string
    unidadeNome?: string
    localTrabalhoNome?: string
  }
  eventos?: { eventos?: EventoSip[] }
}
interface ListaHoleritesSip { holerites?: HoleriteSip[] }
interface ReferenciaSip { mesCodigo?: string; encerrado?: boolean }

export interface ResultadoSip {
  recebidos: number
  inseridos: number
  atualizados: number
  removidos: number
  erros: number
  semHolerite: number
  ano: number
  mes: number
}

export interface OpcoesSincronizacaoSip extends OpcoesSip {
  ano?: number
  mes?: number
  limite?: number
  concorrencia?: number
}

function numero(valor: number | undefined): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0
}

function somaEventos(eventos: EventoSip[], campo: 'provento' | 'desconto', padrao: RegExp): number {
  return eventos.reduce((total, evento) => padrao.test(evento.nome || '') ? total + numero(evento[campo]) : total, 0)
}

function dataValida(valor: string | undefined): Date | null {
  if (!valor) return null
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? null : data
}

function mapearServidor(trabalhador: TrabalhadorSip, holerite: HoleriteSip, ano: number, mes: number): Linha<Prisma.ServidorUncheckedCreateInput> | null {
  const registro = trabalhador.registro?.trim()
  const nome = trabalhador.nome?.trim()
  if (!registro || !nome) return null

  const bases = holerite.bases || {}
  const eventos = holerite.eventos?.eventos || []
  const impostoRenda = somaEventos(eventos, 'desconto', /\bIRRF\b|IMPOSTO.*RENDA/i)
  const previdencia = somaEventos(eventos, 'desconto', /\bINSS\b|PREVID|RPPS/i)
  const totalDescontos = numero(bases.totalDescontos)

  return {
    idExternalRef: `${getSipConfig().entidade}:${registro}:${ano}:${mes}:${TIPO_FOLHA_MENSAL}`,
    dados: {
      nome,
      matricula: String(trabalhador.matricula ?? registro),
      cargo: bases.cargoAtualNome || trabalhador.cargoAtualNome || 'Cargo não informado',
      funcao: null,
      orgaoNome: bases.unidadeNome || trabalhador.unidadeNome || null,
      lotacao: bases.localTrabalhoNome || trabalhador.localTrabalhoNome || bases.subdivisaoNome || trabalhador.subdivisaoNome || bases.divisaoNome || trabalhador.divisaoNome || null,
      vinculo: (trabalhador.vinculoNome || 'não informado').toLowerCase(),
      cargaHoraria: holerite.horasSemanal ? Math.round(holerite.horasSemanal) : null,
      dataAdmissao: dataValida(trabalhador.dataAdmissao),
      anoReferencia: ano,
      mesReferencia: mes,
      remuneracaoBase: numero(bases.valorsalario) || numero(trabalhador.salarioAtualValor),
      gratificacoes: somaEventos(eventos, 'provento', /GRATIF/i),
      adicionais: somaEventos(eventos, 'provento', /ADICIONAL|INSALUBR|PERICULOS|NOTURNO|TEMPO.*SERVIÇO/i),
      indenizacoes: somaEventos(eventos, 'provento', /INDENIZA/i),
      remuneracaoBruta: numero(bases.totalProventos),
      impostoRenda,
      previdencia,
      outrosDescontos: Math.max(0, totalDescontos - impostoRenda - previdencia),
      remuneracaoLiquida: numero(bases.liquido),
    },
  }
}

async function listarTrabalhadores(opcoes: OpcoesSip, limite?: number): Promise<TrabalhadorSip[]> {
  const entidade = getSipConfig().entidade
  const todos: TrabalhadorSip[] = []
  for (let start = 0; ; start += TAMANHO_PAGINA) {
    const resposta = await chamarSip<ListaTrabalhadoresSip>(
      `trabalhadores/ativos/entidade/${encodeURIComponent(entidade)}?start=${start}&max=${TAMANHO_PAGINA}`,
      opcoes,
    )
    const pagina = resposta?.trabalhadores || []
    todos.push(...pagina)
    if (pagina.length < TAMANHO_PAGINA || (limite && todos.length >= limite)) break
  }
  return limite ? todos.slice(0, limite) : todos
}

async function referenciaExiste(ano: number, mes: number, opcoes: OpcoesSip): Promise<{ existe: boolean; encerrada: boolean }> {
  const entidade = getSipConfig().entidade
  const resposta = await chamarSip<ReferenciaSip[]>(
    `referencia/entidade/${encodeURIComponent(entidade)}/ano/${ano}/mes/${mes}/tipo/${TIPO_FOLHA_MENSAL}`,
    opcoes,
  )
  const referencia = resposta?.[0]
  return { existe: Boolean(referencia), encerrada: referencia?.encerrado === true }
}

async function referenciaMaisRecente(ano: number, opcoes: OpcoesSip): Promise<number> {
  for (let mes = 12; mes >= 1; mes--) {
    const referencia = await referenciaExiste(ano, mes, opcoes)
    if (referencia.existe && referencia.encerrada) return mes
  }
  for (let mes = 12; mes >= 1; mes--) {
    if ((await referenciaExiste(ano, mes, opcoes)).existe) return mes
  }
  throw new Error(`Nenhuma folha mensal disponível no SIP para ${ano}`)
}

async function buscarHolerite(trabalhador: TrabalhadorSip, ano: number, mes: number, opcoes: OpcoesSip): Promise<HoleriteSip | null> {
  if (!trabalhador.registro) return null
  const entidade = getSipConfig().entidade
  try {
    const resposta = await chamarSip<ListaHoleritesSip>(
      `holerite/entidade/${encodeURIComponent(entidade)}/ano/${ano}/mes/${mes}/tipo/${TIPO_FOLHA_MENSAL}/registro/${encodeURIComponent(trabalhador.registro)}`,
      opcoes,
    )
    return resposta?.holerites?.[0] || null
  } catch (erro) {
    // O SIP responde 500 para alguns vínculos que não têm holerite naquela referência.
    if (erro instanceof SipApiError && erro.status === 500) return null
    throw erro
  }
}

async function emLotes<T, R>(itens: T[], concorrencia: number, executar: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const resultados: PromiseSettledResult<R>[] = []
  let indice = 0
  async function worker() {
    while (indice < itens.length) {
      const item = itens[indice++]
      try {
        resultados.push({ status: 'fulfilled', value: await executar(item) })
      } catch (reason) {
        resultados.push({ status: 'rejected', reason })
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concorrencia, itens.length) }, worker))
  return resultados
}

export async function sincronizarServidoresSip(opcoes: OpcoesSincronizacaoSip = {}): Promise<ResultadoSip> {
  const ano = opcoes.ano ?? anoAtualManaus()
  const chamada = { config: opcoes.config }
  const mes = opcoes.mes ?? await referenciaMaisRecente(ano, chamada)
  const referencia = await referenciaExiste(ano, mes, chamada)
  if (!referencia.existe) throw new Error(`Folha mensal ${String(mes).padStart(2, '0')}/${ano} não encontrada no SIP`)

  const trabalhadores = await listarTrabalhadores(chamada, opcoes.limite)
  const concorrencia = opcoes.concorrencia ?? getSipConfig().concorrencia
  let processados = 0
  const respostas = await emLotes(trabalhadores, concorrencia, async (trabalhador) => {
    const holerite = await buscarHolerite(trabalhador, ano, mes, chamada)
    processados++
    if (processados % 250 === 0 || processados === trabalhadores.length) {
      console.log(`[sip] holerites ${processados}/${trabalhadores.length} (${String(mes).padStart(2, '0')}/${ano})`)
    }
    return holerite ? mapearServidor(trabalhador, holerite, ano, mes) : null
  })

  const linhas = respostas
    .filter((r): r is PromiseFulfilledResult<Linha<Prisma.ServidorUncheckedCreateInput> | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((linha): linha is Linha<Prisma.ServidorUncheckedCreateInput> => linha !== null)
  const erros = respostas.filter((r) => r.status === 'rejected').length
  const semHolerite = respostas.length - erros - linhas.length
  const gravacao = await gravarEscopo('servidor', { anoReferencia: ano, mesReferencia: mes }, linhas, {
    fonte: FONTE_SIP,
    remover: !opcoes.limite,
  })

  return { recebidos: trabalhadores.length, ...gravacao, erros, semHolerite, ano, mes }
}
