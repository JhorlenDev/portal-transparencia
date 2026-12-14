export interface SipConfig {
  baseUrl: string
  entidade: string
  usuario: string
  senha: string
  timeoutMs: number
  concorrencia: number
}

function inteiroPositivo(valor: string | undefined, padrao: number): number {
  const numero = Number(valor)
  return Number.isInteger(numero) && numero > 0 ? numero : padrao
}

export function getSipConfig(): SipConfig {
  const config = {
    baseUrl: (process.env.SIP_API_BASE_URL || 'http://10.10.0.202:5656/sipwebservices/api').replace(/\/+$/, ''),
    entidade: process.env.SIP_API_ENTIDADE || '001',
    usuario: process.env.SIP_API_USERNAME || '',
    senha: process.env.SIP_API_PASSWORD || '',
    timeoutMs: inteiroPositivo(process.env.SIP_API_TIMEOUT_MS, 30_000),
    concorrencia: Math.min(inteiroPositivo(process.env.SIP_API_CONCURRENCY, 6), 12),
  }

  if (!config.usuario || !config.senha) {
    throw new Error('SIP_API_USERNAME e SIP_API_PASSWORD precisam estar configurados')
  }
  return config
}
