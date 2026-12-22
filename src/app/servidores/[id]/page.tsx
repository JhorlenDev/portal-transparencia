import { notFound } from "next/navigation"
import { BriefcaseBusiness, CalendarDays, Hash, Receipt, UserRound } from "lucide-react"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { CabecalhoDetalhe, Campo, Campos, ListaAnexos, Resumo, Secao, Selo, Voltar, classeDetalhe, formatarData, formatarMoeda } from "@/components/portal/detalhe"
import { StructuredData } from "@/components/portal/structured-data"
import { getServidorDetalhe } from "@/lib/site-data"
import { vinculoServidor } from "@/lib/servidores/vinculo"

export const dynamic = "force-dynamic"
interface PageProps { params: Promise<{ id: string }>; searchParams: Promise<{ retorno?: string }> }
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]

/** Resíduos de ponto flutuante (ex.: 1e-13) não podem virar "-R$ 0,00". */
function valor(numero: number | null | undefined): number {
  const n = numero ?? 0
  return Math.abs(n) < 0.005 ? 0 : n
}

export async function generateMetadata({ params }: PageProps) {
  const servidor = await getServidorDetalhe((await params).id)
  return servidor ? { title: `${servidor.nome} | Servidores Públicos`, description: `${servidor.cargo} - ${servidor.lotacao || servidor.orgaoNome || "Prefeitura de Tefé"}.` } : { title: "Servidor não encontrado" }
}

export default async function ServidorDetalhe({ params, searchParams }: PageProps) {
  const servidor = await getServidorDetalhe((await params).id)
  if (!servidor) notFound()
  const referencia = servidor.mesReferencia ? `${MESES[servidor.mesReferencia - 1]} de ${servidor.anoReferencia}` : String(servidor.anoReferencia || "—")
  const retornoSolicitado = (await searchParams).retorno
  const veioDoDashboard = Boolean(retornoSolicitado?.startsWith('/servidores/dashboard'))
  const voltar = veioDoDashboard && retornoSolicitado ? retornoSolicitado : `/servidores?ano=${servidor.anoReferencia || new Date().getFullYear()}${servidor.mesReferencia ? `&mes=${servidor.mesReferencia}` : ''}`
  const vinculo = vinculoServidor(servidor.vinculo)

  const bruta = valor(servidor.remuneracaoBruta)
  const liquida = valor(servidor.remuneracaoLiquida)
  const destacados: Array<[string, number]> = [
    ["Gratificações", valor(servidor.gratificacoes)],
    ["Adicionais", valor(servidor.adicionais)],
    ["Indenizações", valor(servidor.indenizacoes)],
  ]
  // O bruto vem pronto da folha; os itens destacados são parte dele. O restante (vencimento e
  // demais rubricas) fecha a soma. Se os itens passarem do bruto, a linha não é exibida.
  const demaisProventos = valor(bruta - destacados.reduce((soma, [, v]) => soma + v, 0))
  const proventos: Array<[string, number]> = demaisProventos >= 0 ? [["Vencimento e demais proventos", demaisProventos], ...destacados] : destacados
  const descontosItens: Array<[string, number]> = [
    ["Imposto de renda", valor(servidor.impostoRenda)],
    ["Previdência", valor(servidor.previdencia)],
    ["Outros descontos", valor(servidor.outrosDescontos)],
  ]
  const descontos = valor(descontosItens.reduce((soma, [, v]) => soma + v, 0))

  return <div className={classeDetalhe('servidores')}>
    <StructuredData type="webpage" data={{ title: servidor.nome, description: `${servidor.cargo} - ${referencia}`, url: `/servidores/${servidor.id}` }} />
    <Breadcrumbs items={[{ label: "Transparência", href: "/" }, { label: veioDoDashboard ? "Dashboard" : "Servidores", href: voltar }, { label: servidor.nome }]} />
    <Voltar href={voltar}>{veioDoDashboard ? "Voltar para o dashboard" : "Voltar para os servidores"}</Voltar>

    <CabecalhoDetalhe
      categoria="Servidor público"
      icone={<UserRound aria-hidden />}
      titulo={servidor.nome}
      selos={<Selo className={`ring-0 ${vinculo.cor}`} title={vinculo.original}>{vinculo.label}</Selo>}
      meta={[
        { icone: <BriefcaseBusiness />, texto: servidor.cargo },
        { icone: <Hash />, texto: `Matrícula ${servidor.matricula || "—"}` },
        { icone: <CalendarDays />, texto: referencia },
      ]}
    />

    <Resumo itens={[
      { rotulo: "Bruta", valor: bruta },
      { rotulo: "Descontos", valor: descontos > 0 ? `− ${formatarMoeda(descontos)}` : formatarMoeda(0), tom: descontos > 0 ? "negativo" : "suave" },
      { rotulo: "Líquida", valor: liquida, tom: "positivo" },
    ]} />

    <div className="grid gap-x-3 lg:grid-cols-2 lg:items-start">
      <Secao titulo="Vínculo e lotação" icone={<UserRound />}>
        <Campos>
          <Campo rotulo="Secretaria / órgão" valor={servidor.orgaoNome} />
          <Campo rotulo="Lotação" valor={servidor.lotacao} />
          <Campo rotulo="Função" valor={servidor.funcao} />
          <Campo rotulo="Vínculo" valor={<span className="first-letter:uppercase">{vinculo.original}</span>} />
          <Campo rotulo="Carga horária" valor={servidor.cargaHoraria ? `${servidor.cargaHoraria}h semanais` : null} />
          <Campo rotulo="Admissão" valor={servidor.dataAdmissao ? formatarData(servidor.dataAdmissao) : null} />
        </Campos>
      </Secao>

      <Secao titulo="Composição da remuneração" icone={<Receipt />}>
        <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          <Grupo titulo="Proventos" itens={proventos} total={["Total bruto", bruta]} />
          <Grupo titulo="Descontos" itens={descontosItens} total={["Total de descontos", descontos]} negativo />
        </div>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-t border-slate-200 pt-2.5 sm:grid-cols-[13rem_auto] sm:justify-start">
          <span className="text-[13px] font-bold text-institutional">Remuneração líquida</span>
          <span className="text-[15px] font-extrabold tabular-nums text-emerald-700">{formatarMoeda(liquida)}</span>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Base do cargo (referência): <span className="tabular-nums text-slate-600">{formatarMoeda(valor(servidor.remuneracaoBase))}</span> · Fonte: <span className="uppercase">{servidor.fonte}</span>
        </p>
      </Secao>
    </div>

    <ListaAnexos anexos={servidor.anexos} />
  </div>
}

/** Lista rótulo → valor alinhada à esquerda: o valor fica logo após o rótulo, não no canto oposto. */
function Grupo({ titulo, itens, total, negativo }: { titulo: string; itens: Array<[string, number]>; total: [string, number]; negativo?: boolean }) {
  const sinal = (numero: number) => negativo && numero > 0 ? "− " : ""
  return <div className="min-w-0">
    <p className={`mb-1 text-[10px] font-bold uppercase tracking-[0.06em] ${negativo ? "text-red-700" : "text-emerald-700"}`}>{titulo}</p>
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-[13px] sm:grid-cols-[minmax(0,13rem)_auto] sm:justify-start">
      {itens.map(([rotulo, numero]) => <div key={rotulo} className="contents">
        <dt className="min-w-0 text-slate-600">{rotulo}</dt>
        <dd className={`font-semibold tabular-nums ${numero === 0 ? "text-slate-400" : negativo ? "text-red-700" : "text-text-primary"}`}>{sinal(numero)}{formatarMoeda(numero)}</dd>
      </div>)}
      <dt className="mt-1 border-t border-slate-100 pt-1 font-bold text-institutional">{total[0]}</dt>
      <dd className={`mt-1 border-t border-slate-100 pt-1 font-extrabold tabular-nums ${negativo && total[1] > 0 ? "text-red-700" : "text-institutional"}`}>{sinal(total[1])}{formatarMoeda(total[1])}</dd>
    </dl>
  </div>
}
