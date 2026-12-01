import { obterClimaAtual } from "@/lib/clima"

export const runtime = "nodejs"

export async function GET() {
  try {
    const resultado = await obterClimaAtual()
    return Response.json(resultado, {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=1800, stale-if-error=86400",
      },
    })
  } catch (erro) {
    console.error("[clima] não foi possível obter o clima:", erro)
    return Response.json(
      { error: "Clima temporariamente indisponível" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }
}
