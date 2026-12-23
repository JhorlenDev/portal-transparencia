import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { AlertTriangle, Banknote, CalendarDays, ClipboardCheck, FileText, Hash, Loader2, WalletCards } from "lucide-react"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { CabecalhoDetalhe, Campo, Campos, ListaAnexos, Nota, Resumo, Secao, Selo, TABELA, TextoLongo, Voltar, classeDetalhe, formatarData, formatarMoeda } from "@/components/portal/detalhe"
import { StructuredData } from "@/components/portal/structured-data"
import { getDespesaDetalhe } from "@/lib/site-data"
import { MovimentosIndisponiveisError, buscarMovimentosEmpenho } from "@/lib/fiorilli/movimentos-empenho"

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

type Despesa = NonNullable<Awaited<ReturnType<typeof getDespesaDetalhe>>>

const TIPOS_EMPENHO: Record<string, string> = {
  OR: "Ordinário",
  ES: "Estimativo",
  GL: "Global",
  AN: "Anulação",
}

function titulo(despesa: Despesa): string {
  return `Empenho ${despesa.numeroEmpenho}/${despesa.exercicio}`
}

export async function generateMetadata({ params }: PageProps) {
  const despesa = await getDespesaDetalhe((await params).id)
  if (!despesa) return { title: "Despesa não encontrada | Portal da Transparência" }
  return {
    title: `${titulo(despesa)} - ${despesa.credorNome ?? 'Despesa'} | Portal da Transparência`,
    description: `${titulo(despesa)}: ${formatarMoeda(despesa.valorEmpenhado)} empenhados para ${despesa.credorNome ?? 'credor não informado'}. ${despesa.objeto?.slice(0, 120) ?? ''}`,
  }
}

/** Liquidacoes e pagamentos consultados na hora na Fiorilli (com cache de 10 minutos). */
async function Movimentacao({ despesa }: { despesa: Despesa }) {
  const payload = (despesa.payload ?? {}) as Record<string, string | null>
  let movimentos
  try {
    movimentos = await buscarMovimentosEmpenho({
      exercicio: despesa.exercicio,
      numeroEmpenho: despesa.numeroEmpenho,
      tipoEmpenho: despesa.tipoEmpenho!,
      empresa: payload.EMPRESA ?? '1',
      pkemp: payload.PKEMP,
    })
  } catch (erro) {
    if (erro instanceof MovimentosIndisponiveisError) {
      return (
        <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-[13px] text-slate-600">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          O sistema contábil só disponibiliza o histórico detalhado de liquidações e pagamentos dos empenhos da Prefeitura.
          Os valores empenhado, liquidado e pago desta despesa, mostrados acima, estão atualizados.
        </p>
      )
    }
    return (
      <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        O sistema contábil não respondeu agora, então o histórico de liquidações e pagamentos não pôde ser carregado.
        Os demais dados desta página continuam válidos. Tente novamente em alguns minutos.
      </p>
    )
  }

  const totalPago = movimentos.pagamentos.reduce((t, p) => t + p.valorPago, 0)
  const totalDescontos = movimentos.pagamentos.reduce((t, p) => t + p.desconto, 0)

  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-2">
      <div className="min-w-0">
        <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-amber-700"><ClipboardCheck className="h-3.5 w-3.5" aria-hidden /> Liquidações</h3>
        {movimentos.liquidacoes.length === 0 ? (
          <p className="py-2 text-[12.5px] text-slate-500">Nenhuma liquidação registrada.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={TABELA.tabela}>
              <thead>
                <tr className={TABELA.cabecalho}>
                  <th className="py-2 pr-3 font-medium">Nº</th>
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 font-medium">Valor</th>
                </tr>
              </thead>
              <tbody className={TABELA.corpo}>
                {movimentos.liquidacoes.map((l, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3 text-slate-700">{l.numero ?? '-'}</td>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-700">{formatarData(l.data)}</td>
                    <td className="py-2 whitespace-nowrap tabular-nums font-medium text-slate-900">{formatarMoeda(l.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="min-w-0">
        <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-emerald-700"><Banknote className="h-3.5 w-3.5" aria-hidden /> Pagamentos</h3>
        {movimentos.pagamentos.length === 0 ? (
          <p className="py-2 text-[12.5px] text-slate-500">Nenhum pagamento registrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={TABELA.tabela}>
              <thead>
                <tr className={TABELA.cabecalho}>
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Ordem</th>
                  <th className="py-2 pr-3 font-medium">Valor</th>
                  <th className="py-2 pr-3 font-medium">Desconto</th>
                  <th className="py-2 font-medium">Pago</th>
                </tr>
              </thead>
              <tbody className={TABELA.corpo}>
                {movimentos.pagamentos.map((p, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-700">{formatarData(p.data)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-700">
                      {p.ordem ?? '-'}
                      {p.parcela !== null && <span className="text-[11px] text-slate-500"> · parcela {p.parcela}</span>}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums text-slate-700">{formatarMoeda(p.valor)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums text-slate-500">{p.desconto ? formatarMoeda(p.desconto) : '-'}</td>
                    <td className="py-2 whitespace-nowrap tabular-nums font-medium text-emerald-700">{formatarMoeda(p.valorPago)}</td>
                  </tr>
                ))}
              </tbody>
              {movimentos.pagamentos.length > 1 && (
                <tfoot>
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="py-2 pr-3" colSpan={3}>Total</td>
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums text-slate-600">{totalDescontos ? formatarMoeda(totalDescontos) : '-'}</td>
                    <td className="py-2 whitespace-nowrap tabular-nums text-emerald-700">{formatarMoeda(totalPago)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      <div className="lg:col-span-2">
        {totalDescontos > 0 && <Nota>Descontos são retenções feitas no pagamento (impostos, contribuições), repassadas aos respectivos órgãos.</Nota>}
        <Nota>
          Consultado no sistema contábil em {movimentos.consultadoEm.toLocaleString('pt-BR', { timeZone: 'America/Manaus' })}.
          Pagamentos de restos a pagar feitos em exercícios seguintes não aparecem aqui.
        </Nota>
      </div>
    </div>
  )
}

export default async function DespesaDetalhe({ params }: PageProps) {
  const despesa = await getDespesaDetalhe((await params).id)
  if (!despesa) notFound()

  const anulacao = despesa.tipoEmpenho === 'AN'
  // EMPENHADO e o valor bruto; as anulacoes vem negativas em valorAnulado (e como lancamentos proprios).
  const anulado = !anulacao && despesa.valorAnulado ? despesa.valorAnulado : 0
  const empenhadoLiquido = (despesa.valorEmpenhado ?? 0) + anulado
  const percentual = (valor: number | null) => {
    if (empenhadoLiquido <= 0 || valor === null) return undefined
    const base = anulado ? 'do empenhado após anulações' : 'do empenhado'
    return `${((valor / empenhadoLiquido) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ${base}`
  }
  const consultaMovimentos = despesa.fonte === 'fiorilli' && !anulacao && Boolean(despesa.tipoEmpenho)
  const elemento = [despesa.elementoDespesa, despesa.elementoDespesaNome].filter(Boolean).join(' - ')
  const fonteRecurso = [despesa.fonteRecurso, despesa.fonteRecursoNome].filter(Boolean).join(' - ')
  const licitacao = [despesa.modalidadeLicitacao, despesa.numeroLicitacao && `nº ${despesa.numeroLicitacao}`].filter(Boolean).join(' ')
  const voltar = `/despesas?ano=${despesa.exercicio}`

  return (
    <div className={classeDetalhe('despesas')}>
      <StructuredData
        type="webpage"
        data={{
          title: titulo(despesa),
          description: `${titulo(despesa)} - ${despesa.credorNome ?? ''}`,
          url: `/despesas/${despesa.id}`,
          breadcrumbs: [
            { name: "Home", url: "/" },
            { name: "Despesas", url: "/despesas" },
            { name: titulo(despesa), url: `/despesas/${despesa.id}` },
          ]
        }}
      />

      <Breadcrumbs items={[
        { label: "Transparência", href: "/" },
        { label: "Despesas", href: voltar },
        { label: titulo(despesa) },
      ]} />

      <Voltar href={voltar}>Voltar para as despesas de {despesa.exercicio}</Voltar>

      <CabecalhoDetalhe
        categoria="Despesa pública"
        icone={<WalletCards aria-hidden />}
        titulo={titulo(despesa)}
        selos={despesa.tipoEmpenho && <Selo tom={anulacao ? 'perigo' : 'sucesso'}>{TIPOS_EMPENHO[despesa.tipoEmpenho] ?? despesa.tipoEmpenho}</Selo>}
        destaque={despesa.credorNome ?? 'Credor não informado'}
        meta={[
          { icone: <Hash />, texto: despesa.credorCpfCnpj && `CPF/CNPJ ${despesa.credorCpfCnpj}` },
          { icone: <CalendarDays />, texto: `Emitido em ${formatarData(despesa.dataEmpenho)}` },
        ]}
      >
        <TextoLongo rotulo="Histórico" texto={despesa.historico || despesa.objeto} />
        {anulacao && (
          <p className="text-[12.5px] text-red-700">
            Este lançamento é uma anulação: cancela total ou parcialmente um empenho e entra com valor negativo nos totais.
          </p>
        )}
      </CabecalhoDetalhe>

      <Resumo itens={[
        { rotulo: "Empenhado", valor: despesa.valorEmpenhado, detalhe: anulado ? `anulado ${formatarMoeda(-anulado)} · líquido ${formatarMoeda(empenhadoLiquido)}` : undefined },
        { rotulo: "Liquidado", valor: despesa.valorLiquidado, detalhe: percentual(despesa.valorLiquidado) },
        { rotulo: "Pago", valor: despesa.valorPago, tom: "positivo", detalhe: percentual(despesa.valorPago) },
      ]} />

      <Secao titulo="Classificação da despesa" icone={<FileText />}>
        <Campos>
            <Campo rotulo="Órgão" valor={despesa.orgaoNome} />
            <Campo rotulo="Unidade" valor={despesa.unidadeNome} />
            <Campo rotulo="Função" valor={despesa.funcao} />
            <Campo rotulo="Subfunção" valor={despesa.subfuncao} />
            <Campo rotulo="Programa" valor={despesa.programa} />
            <Campo rotulo="Ação" valor={despesa.acao} />
            <Campo rotulo="Elemento de despesa" valor={elemento} />
            <Campo rotulo="Fonte de recurso" valor={fonteRecurso} />
            <Campo
              rotulo="Licitação"
              valor={despesa.licitacaoId
                ? <Link href={`/licitacoes/${despesa.licitacaoId}`} className="text-digital hover:underline">{licitacao}</Link>
                : licitacao}
            />
        </Campos>
      </Secao>

      {consultaMovimentos && (
        <Secao titulo="Movimentação do empenho" icone={<Banknote />}>
          <Suspense
            fallback={
              <p className="flex items-center gap-2 py-1 text-[13px] text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Consultando liquidações e pagamentos no sistema contábil...
              </p>
            }
          >
            <Movimentacao despesa={despesa} />
          </Suspense>
        </Secao>
      )}

      <ListaAnexos anexos={despesa.anexos} />
    </div>
  )
}
