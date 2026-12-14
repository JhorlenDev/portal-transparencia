import { prisma } from '@/lib/prisma'
import { anoAtualManaus } from '@/lib/fiorilli/parse'
import { sincronizarServidoresSip, type OpcoesSincronizacaoSip, type ResultadoSip, FONTE_SIP } from './servidores'

type OrigemSip = 'MANUAL' | 'AGENDADO' | 'CLI'

interface EstadoSip { executando: boolean }
const estadoKey = Symbol.for('portal-transparencia.sip-sync')

function estado(): EstadoSip {
  const global = globalThis as typeof globalThis & { [estadoKey]?: EstadoSip }
  global[estadoKey] ??= { executando: false }
  return global[estadoKey]
}

export async function sincronizarSip(opcoes: OpcoesSincronizacaoSip & { origem?: OrigemSip } = {}): Promise<ResultadoSip> {
  const atual = estado()
  if (atual.executando) throw new Error('Já existe uma sincronização com o SIP em andamento')
  atual.executando = true
  const inicio = Date.now()
  const ano = opcoes.ano ?? anoAtualManaus()
  const log = await prisma.sincronizacaoLog.create({
    data: {
      fonte: FONTE_SIP,
      modulo: 'servidores',
      listagem: 'trabalhadores/ativos,holerite',
      exercicio: ano,
      periodo: opcoes.mes ? `${ano}-${String(opcoes.mes).padStart(2, '0')}` : `${ano}-mais-recente`,
      origem: opcoes.origem ?? 'MANUAL',
    },
  })

  try {
    const resultado = await sincronizarServidoresSip(opcoes)
    await prisma.sincronizacaoLog.update({
      where: { id: log.id },
      data: {
        status: resultado.erros ? 'DIVERGENTE' : 'SUCESSO',
        recebidos: resultado.recebidos,
        inseridos: resultado.inseridos,
        atualizados: resultado.atualizados,
        removidos: resultado.removidos,
        erros: resultado.erros,
        mensagemErro: resultado.semHolerite ? `${resultado.semHolerite} vínculo(s) sem holerite na referência` : null,
        periodo: `${resultado.ano}-${String(resultado.mes).padStart(2, '0')}`,
        finalizadoEm: new Date(),
        duracaoMs: Date.now() - inicio,
      },
    })
    return resultado
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro)
    await prisma.sincronizacaoLog.update({
      where: { id: log.id },
      data: { status: 'ERRO', mensagemErro: mensagem, finalizadoEm: new Date(), duracaoMs: Date.now() - inicio },
    })
    throw erro
  } finally {
    atual.executando = false
  }
}
