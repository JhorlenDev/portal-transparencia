const LATITUDE_TEFE = "-3.3542"
const LONGITUDE_TEFE = "-64.7111"
const CACHE_MS = 30 * 60 * 1000
const TIMEOUT_MS = 8_000

const MET_URL = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${LATITUDE_TEFE}&lon=${LONGITUDE_TEFE}`
const OPEN_METEO_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LATITUDE_TEFE}&longitude=${LONGITUDE_TEFE}&current=temperature_2m,weather_code&timezone=America%2FManaus`
const USER_AGENT = "PortalTransparenciaTefe/1.0 https://portaltransparencia.tefe.am.gov.br"

export interface ClimaAtual {
  temperatura: number
  condicao: string
  fonte: "MET Norway" | "Open-Meteo"
  atualizadoEm: string
}

interface EstadoClima {
  valor: ClimaAtual | null
  expiraEm: number
  consulta: Promise<ClimaAtual> | null
}

const estadoKey = Symbol.for("portal-transparencia.clima")

function estado(): EstadoClima {
  const global = globalThis as typeof globalThis & { [estadoKey]?: EstadoClima }
  global[estadoKey] ??= { valor: null, expiraEm: 0, consulta: null }
  return global[estadoKey]
}

function descricaoMet(simbolo: string | undefined): string {
  const codigo = simbolo?.toLowerCase() || ""
  if (codigo.includes("thunder")) return "Trovoadas"
  if (codigo.includes("snow") || codigo.includes("sleet")) return "Chuva com gelo"
  if (codigo.includes("rain") || codigo.includes("drizzle")) return "Chuva"
  if (codigo.includes("fog")) return "Neblina"
  if (codigo.includes("cloudy")) return "Nublado"
  if (codigo.includes("partlycloudy")) return "Parcialmente nublado"
  if (codigo.includes("fair")) return "Poucas nuvens"
  if (codigo.includes("clearsky")) return "Céu limpo"
  return "Clima em Tefé"
}

function descricaoOpenMeteo(codigo: number | undefined): string {
  if (codigo === 0) return "Céu limpo"
  if (codigo !== undefined && codigo <= 3) return "Parcialmente nublado"
  if (codigo !== undefined && codigo <= 48) return "Neblina"
  if (codigo !== undefined && codigo <= 67) return "Chuva"
  if (codigo !== undefined && codigo <= 82) return "Pancadas de chuva"
  if (codigo !== undefined && codigo >= 95) return "Trovoadas"
  return "Clima em Tefé"
}

async function fetchComTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, cache: "no-store", signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function consultarMet(): Promise<ClimaAtual> {
  const response = await fetchComTimeout(MET_URL, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  })
  if (!response.ok) throw new Error(`MET Norway respondeu HTTP ${response.status}`)

  const data = await response.json() as {
    properties?: {
      timeseries?: Array<{
        time?: string
        data?: {
          instant?: { details?: { air_temperature?: number } }
          next_1_hours?: { summary?: { symbol_code?: string } }
          next_6_hours?: { summary?: { symbol_code?: string } }
        }
      }>
    }
  }
  const atual = data.properties?.timeseries?.[0]
  if (!atual) throw new Error("MET Norway não informou a previsão atual")
  const temperatura = atual?.data?.instant?.details?.air_temperature
  if (typeof temperatura !== "number") throw new Error("MET Norway não informou a temperatura")
  const simbolo = atual.data?.next_1_hours?.summary?.symbol_code
    ?? atual.data?.next_6_hours?.summary?.symbol_code

  return {
    temperatura: Math.round(temperatura),
    condicao: descricaoMet(simbolo),
    fonte: "MET Norway",
    atualizadoEm: atual.time ?? new Date().toISOString(),
  }
}

async function consultarOpenMeteo(): Promise<ClimaAtual> {
  const response = await fetchComTimeout(OPEN_METEO_URL)
  if (!response.ok) throw new Error(`Open-Meteo respondeu HTTP ${response.status}`)

  const data = await response.json() as {
    current?: { time?: string; temperature_2m?: number; weather_code?: number }
  }
  const temperatura = data.current?.temperature_2m
  if (typeof temperatura !== "number") throw new Error("Open-Meteo não informou a temperatura")

  return {
    temperatura: Math.round(temperatura),
    condicao: descricaoOpenMeteo(data.current?.weather_code),
    fonte: "Open-Meteo",
    atualizadoEm: data.current?.time ?? new Date().toISOString(),
  }
}

async function atualizarClima(): Promise<ClimaAtual> {
  try {
    return await consultarMet()
  } catch (erroMet) {
    console.warn("[clima] MET Norway indisponível; tentando Open-Meteo:", erroMet)
    return consultarOpenMeteo()
  }
}

export async function obterClimaAtual(): Promise<{ clima: ClimaAtual; desatualizado: boolean }> {
  const atual = estado()
  if (atual.valor && Date.now() < atual.expiraEm) {
    return { clima: atual.valor, desatualizado: false }
  }

  atual.consulta ??= atualizarClima()
  try {
    const clima = await atual.consulta
    atual.valor = clima
    atual.expiraEm = Date.now() + CACHE_MS
    return { clima, desatualizado: false }
  } catch (erro) {
    if (atual.valor) {
      console.warn("[clima] fontes indisponíveis; usando último valor válido:", erro)
      atual.expiraEm = Date.now() + 5 * 60 * 1000
      return { clima: atual.valor, desatualizado: true }
    }
    throw erro
  } finally {
    atual.consulta = null
  }
}
