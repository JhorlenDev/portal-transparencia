import { getSipConfig, type SipConfig } from './config'

export class SipApiError extends Error {
  constructor(message: string, public readonly status: number | null) {
    super(message)
    this.name = 'SipApiError'
  }
}

export interface OpcoesSip {
  config?: Partial<SipConfig>
}

export async function chamarSip<T>(caminho: string, opcoes: OpcoesSip = {}): Promise<T | null> {
  const config = { ...getSipConfig(), ...opcoes.config }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.timeoutMs)

  try {
    const response = await fetch(`${config.baseUrl}/${caminho.replace(/^\/+/, '')}`, {
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${Buffer.from(`${config.usuario}:${config.senha}`).toString('base64')}`,
      },
    })

    if (response.status === 204 || response.status === 404) return null
    if (!response.ok) throw new SipApiError(`SIP respondeu HTTP ${response.status}`, response.status)

    const texto = await response.text()
    if (!texto.trim()) return null
    try {
      return JSON.parse(texto) as T
    } catch {
      throw new SipApiError('SIP devolveu uma resposta que não é JSON', response.status)
    }
  } catch (erro) {
    if (erro instanceof SipApiError) throw erro
    const mensagem = erro instanceof Error ? erro.message : String(erro)
    throw new SipApiError(`Falha ao consultar o SIP: ${mensagem}`, null)
  } finally {
    clearTimeout(timer)
  }
}
