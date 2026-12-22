import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { acessoDashboardLiberado } from '@/lib/admin-session'
import { getServidoresRankingDetalhes, type TipoRankingServidor } from '@/lib/site-data'

export const dynamic = 'force-dynamic'

const TIPOS = new Set<TipoRankingServidor>(['remuneracao', 'gratificacao', 'orgao', 'lotacao', 'cargo', 'vinculo'])

export async function GET(request: NextRequest) {
  if (!(await acessoDashboardLiberado(await cookies()))) {
    return NextResponse.json({ error: 'Acesso restrito: informe a senha do dashboard.' }, { status: 401 })
  }
  const params = request.nextUrl.searchParams
  const tipoRecebido = params.get('tipo') as TipoRankingServidor | null
  const ano = Number(params.get('ano'))
  const mes = Number(params.get('mes'))
  const limite = Number(params.get('limite') || 100)

  if (!tipoRecebido || !TIPOS.has(tipoRecebido) || !Number.isInteger(ano) || !Number.isInteger(mes) || mes < 1 || mes > 12) {
    return NextResponse.json({ error: 'Parâmetros inválidos.' }, { status: 400 })
  }

  try {
    const resultado = await getServidoresRankingDetalhes({
      anoReferencia: ano,
      mesReferencia: mes,
      search: params.get('q') || undefined,
      vinculo: params.get('vinculo') || undefined,
      orgao: params.get('orgao') || undefined,
      cargo: params.get('cargo') || undefined,
      lotacao: params.get('lotacao') || undefined,
    }, tipoRecebido, params.get('valor') || undefined, Number.isFinite(limite) ? limite : 100)
    return NextResponse.json(resultado, { headers: { 'cache-control': 'private, max-age=60' } })
  } catch (erro) {
    console.error('[servidores/dashboard] erro:', erro)
    return NextResponse.json({ error: 'Não foi possível carregar os detalhes.' }, { status: 500 })
  }
}
