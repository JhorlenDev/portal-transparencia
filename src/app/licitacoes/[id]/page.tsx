import Link from "next/link"
import { notFound } from "next/navigation"
import { Building2, CalendarClock, CalendarDays, FileSignature, Hash, Info, Receipt, Scale } from "lucide-react"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { StructuredData } from "@/components/portal/structured-data"
import { CabecalhoDetalhe, Campo, Campos, ListaAnexos, Nota, Resumo, Secao, Selo, TABELA, TabelaEmpenhos, TextoLongo, Voltar, classeDetalhe, formatarData, formatarMoeda } from "@/components/portal/detalhe"
import { getLicitacaoDetalhe } from "@/lib/site-data"
import { parseMoney } from "@/lib/fiorilli/parse"
import { statusLicitacao } from "../status"

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

type Licitacao = NonNullable<Awaited<ReturnType<typeof getLicitacaoDetalhe>>>

/** A Fiorilli corta o objeto da licitacao (DISCR) em 150 caracteres; o do contrato vem inteiro. */
const LIMITE_OBJETO_FIORILLI = 150

function objetoCompleto(licitacao: Licitacao): { texto: string; origem: 'contrato' | 'cortado' | null } {
  const cortado = licitacao.fonte === 'fiorilli' && licitacao.objeto.length >= LIMITE_OBJETO_FIORILLI
  if (!cortado) return { texto: licitacao.objeto, origem: null }
  const inicio = licitacao.objeto.slice(0, 140).toLowerCase()
  const doContrato = licitacao.contratos.find((c) => c.objeto.length > licitacao.objeto.length && c.objeto.toLowerCase().startsWith(inicio))
  return doContrato ? { texto: doContrato.objeto, origem: 'contrato' } : { texto: licitacao.objeto, origem: 'cortado' }
}

function titulo(licitacao: Licitacao): string {
  return `Licitação ${licitacao.numero}/${licitacao.ano}`
}

export async function generateMetadata({ params }: PageProps) {
  const licitacao = await getLicitacaoDetalhe((await params).id)
  if (!licitacao) return { title: "Licitação não encontrada | Portal da Transparência" }
  return {
    title: `${titulo(licitacao)} - ${licitacao.modalidade} | Portal da Transparência`,
    description: `${titulo(licitacao)} (${licitacao.modalidade}): ${licitacao.objeto.slice(0, 150)}`,
  }
}

export default async function LicitacaoDetalhe({ params }: PageProps) {
  const licitacao = await getLicitacaoDetalhe((await params).id)
  if (!licitacao) notFound()

  const fiorilli = licitacao.fonte === 'fiorilli'
  const payload = (licitacao.payload ?? {}) as Record<string, string | null>
  const status = statusLicitacao(licitacao.status)
  const objeto = objetoCompleto(licitacao)
  // VALOR1 da Fiorilli e o valor final do processo (ex.: estimado 262.800, homologado 254.400 = valor do contrato).
  const valorHomologado = fiorilli ? parseMoney(payload.VALOR1) : null
  const totalContratado = licitacao.contratos.reduce((t, c) => t + (c.valorAtual ?? c.valorInicial), 0)
  // Datas extras da Fiorilli, so exibidas: chegam como "DD/MM/YYYY 00:00:00".
  const envio = payload.DTENV ? `${payload.DTENV.slice(0, 10)}${payload.HORENV ? ` às ${payload.HORENV}` : ''}` : null
  const propostas = payload.DTPROPOSTAINI
    ? `${payload.DTPROPOSTAINI.slice(0, 10)}${payload.DTPROPOSTAFIM ? ` a ${payload.DTPROPOSTAFIM.slice(0, 10)}` : ''}`
    : null
  const voltar = `/licitacoes?ano=${licitacao.ano}`

  return (
    <div className={classeDetalhe('licitacoes')}>
      <StructuredData
        type="webpage"
        data={{
          title: titulo(licitacao),
          description: `${titulo(licitacao)} - ${licitacao.modalidade}`,
          url: `/licitacoes/${licitacao.id}`,
          breadcrumbs: [
            { name: "Home", url: "/" },
            { name: "Licitações", url: "/licitacoes" },
            { name: titulo(licitacao), url: `/licitacoes/${licitacao.id}` },
          ]
        }}
      />

      <Breadcrumbs items={[
        { label: "Transparência", href: "/" },
        { label: "Licitações", href: voltar },
        { label: titulo(licitacao) },
      ]} />

      <Voltar href={voltar}>Voltar para as licitações de {licitacao.ano}</Voltar>

      <CabecalhoDetalhe
        categoria="Licitação"
        icone={<Scale aria-hidden />}
        titulo={titulo(licitacao)}
        selos={<><Selo className={status.cor}>{status.label}</Selo><Selo>{licitacao.modalidade}</Selo></>}
        meta={[
          { icone: <Hash />, texto: licitacao.numeroProcesso && `Processo ${licitacao.numeroProcesso}` },
          { icone: <CalendarDays />, texto: licitacao.dataAbertura && `Abertura em ${formatarData(licitacao.dataAbertura)}` },
          { icone: <Building2 />, texto: licitacao.orgaoNome },
        ]}
      >
        <TextoLongo rotulo="Objeto" texto={objeto.origem === 'cortado' ? `${objeto.texto}…` : objeto.texto} />
        {objeto.origem && (
          <p className="text-[11.5px] text-slate-500">
            {objeto.origem === 'contrato'
              ? 'O sistema contábil publica o objeto da licitação cortado em 150 caracteres; o texto completo acima vem do contrato gerado por ela.'
              : 'O sistema contábil publica o objeto da licitação cortado em 150 caracteres.'}
          </p>
        )}
        <TextoLongo rotulo="Justificativa" texto={licitacao.justificativa} />
      </CabecalhoDetalhe>

      <Resumo itens={[
        licitacao.valorEstimado !== null && { rotulo: "Valor estimado", valor: licitacao.valorEstimado },
        valorHomologado !== null && {
          rotulo: "Valor homologado", valor: valorHomologado, tom: "positivo",
          detalhe: licitacao.valorEstimado && valorHomologado < licitacao.valorEstimado ? `${formatarMoeda(licitacao.valorEstimado - valorHomologado)} abaixo do estimado` : undefined,
        },
        licitacao.contratos.length > 0 && { rotulo: "Total contratado", valor: totalContratado, detalhe: `${licitacao.contratos.length} contrato${licitacao.contratos.length > 1 ? 's' : ''}` },
      ]} />

      <Secao titulo="Dados do processo" icone={<CalendarClock />}>
        <Campos>
          <Campo rotulo="Número do processo" valor={licitacao.numeroProcesso} />
          <Campo rotulo="Nº do edital" valor={licitacao.numeroEdital} />
          <Campo rotulo="Abertura" valor={licitacao.dataAbertura ? formatarData(licitacao.dataAbertura) : null} />
          <Campo rotulo="Encerramento" valor={licitacao.dataEncerramento ? formatarData(licitacao.dataEncerramento) : null} />
          <Campo rotulo="Envio" valor={envio} />
          <Campo rotulo="Recebimento de propostas" valor={propostas} />
          <Campo rotulo="Registro de preço" valor={licitacao.registroPreco === null ? null : licitacao.registroPreco ? 'Sim' : 'Não'} />
          <Campo rotulo="Critério de julgamento" valor={licitacao.criterioJulgamento} />
          <Campo rotulo="Fundamento legal" valor={licitacao.fundamentoLegal} />
          <Campo rotulo="Regulamento" valor={licitacao.regulamento} />
          <Campo rotulo="Tipo de objeto" valor={licitacao.tipoObjeto} />
          <Campo rotulo="Autoridade" valor={licitacao.autoridade} />
          <Campo
            rotulo="PNCP"
            valor={licitacao.linkPncp
              ? <a href={licitacao.linkPncp} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">Ver no Portal Nacional de Contratações Públicas</a>
              : null}
          />
        </Campos>
        {fiorilli && (
          <Nota icone={<Info aria-hidden />}>
            Edital, participantes e vencedor não são publicados pelo sistema contábil (Fiorilli) e por isso não aparecem aqui.
          </Nota>
        )}
      </Secao>

      {licitacao.contratos.length > 0 && (
        <Secao titulo="Contratos desta licitação" icone={<FileSignature />}>
          <div className="-mx-4 overflow-x-auto px-4">
            <table className={TABELA.tabela}>
              <thead>
                <tr className={TABELA.cabecalho}>
                  <th className="py-2 pr-3 font-medium">Contrato</th>
                  <th className="py-2 pr-3 font-medium">Contratado</th>
                  <th className="py-2 pr-3 font-medium">Vigência</th>
                  <th className="py-2 text-right font-medium">Valor</th>
                </tr>
              </thead>
              <tbody className={TABELA.corpo}>
                {licitacao.contratos.map((c) => (
                  <tr key={c.id} className="align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <Link href={`/contratos/${c.id}`} className="font-medium text-digital hover:underline">
                        {c.numero.includes('/') ? c.numero : `${c.numero}/${c.ano}`}
                      </Link>
                      <p className="text-[11px] capitalize text-slate-500">{c.status}</p>
                    </td>
                    <td className="py-2 pr-3 min-w-[12rem]">
                      {c.contratadoNome}
                      {c.contratadoCnpj && <p className="text-[11px] text-slate-500 whitespace-nowrap">{c.contratadoCnpj}</p>}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {formatarData(c.dataInicioVigencia)}
                      <p className="text-[11px] text-slate-500">até {formatarData(c.dataFimVigencia)}</p>
                    </td>
                    <td className="py-2 text-right font-medium tabular-nums text-emerald-700 whitespace-nowrap">{formatarMoeda(c.valorAtual ?? c.valorInicial)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Secao>
      )}

      {licitacao.empenhos.length > 0 && (
        <Secao titulo="Empenhos deste processo" icone={<Receipt />}>
          <TabelaEmpenhos empenhos={licitacao.empenhos} />
        </Secao>
      )}

      <ListaAnexos anexos={licitacao.anexos} />
    </div>
  )
}
