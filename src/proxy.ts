import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_SESSAO, acessoDashboardLiberado, validarTokenSessao } from '@/lib/admin-session'

/** Pagina de senha do dashboard de servidores (fica fora da protecao, senao nao abre). */
const ROTA_ACESSO_DASHBOARD = '/servidores/dashboard/acesso'

/**
 * Protege a area administrativa e o dashboard de servidores. A validacao aqui e apenas da
 * assinatura do cookie (sem tocar no banco); as rotas de API revalidam no servidor.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (pathname.startsWith('/servidores/dashboard') || pathname.startsWith('/api/servidores/dashboard')) {
    if (pathname === ROTA_ACESSO_DASHBOARD) return NextResponse.next()
    if (await acessoDashboardLiberado(request.cookies)) return NextResponse.next()

    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Acesso restrito: informe a senha do dashboard.' }, { status: 401 })
    }
    const destino = new URL(ROTA_ACESSO_DASHBOARD, request.url)
    destino.searchParams.set('retorno', `${pathname}${search}`)
    return NextResponse.redirect(destino)
  }

  if (pathname === '/admin/login') return NextResponse.next()

  const token = request.cookies.get(COOKIE_SESSAO)?.value
  if (await validarTokenSessao(token)) return NextResponse.next()

  const destino = new URL('/admin/login', request.url)
  destino.searchParams.set('retorno', `${pathname}${search}`)
  return NextResponse.redirect(destino)
}

export const config = {
  matcher: ['/admin/:path*', '/servidores/dashboard', '/servidores/dashboard/:path*', '/api/servidores/dashboard/:path*', '/api/servidores/dashboard'],
}
