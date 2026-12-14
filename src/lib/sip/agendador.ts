import { proximaExecucao, parsearHorarios, formatarHorario } from '@/lib/fiorilli/agendador'
import { sincronizarSip } from './sync'

const HORARIO_PADRAO = '03:30'
interface EstadoAgendadorSip { iniciado: boolean; timer: ReturnType<typeof setTimeout> | null }
const estadoKey = Symbol.for('portal-transparencia.sip-agendador')

function estado(): EstadoAgendadorSip {
  const global = globalThis as typeof globalThis & { [estadoKey]?: EstadoAgendadorSip }
  global[estadoKey] ??= { iniciado: false, timer: null }
  return global[estadoKey]
}

function agendar(): void {
  const proxima = proximaExecucao(new Date(), parsearHorarios(process.env.SIP_SYNC_HORARIO || HORARIO_PADRAO))
  estado().timer = setTimeout(() => {
    void sincronizarSip({ origem: 'AGENDADO' })
      .then((r) => console.log(`[sip] sincronização agendada concluída: ${r.inseridos} inserido(s), ${r.atualizados} atualizado(s)`))
      .catch((erro) => console.error('[sip] sincronização agendada falhou:', erro))
      .finally(agendar)
  }, proxima.quando.getTime() - Date.now())
}

export function iniciarAgendadorSip(): void {
  const atual = estado()
  if (atual.iniciado || process.env.SIP_SYNC_ENABLED !== 'true') return
  atual.iniciado = true
  agendar()
  const horarios = parsearHorarios(process.env.SIP_SYNC_HORARIO || HORARIO_PADRAO).map(formatarHorario)
  console.log(`[sip] sincronização de servidores agendada diariamente às ${horarios.join(', ')} (Manaus)`)
}
