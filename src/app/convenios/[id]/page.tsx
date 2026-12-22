import { notFound } from "next/navigation"
import { Building2, CalendarDays, ExternalLink, HandCoins, Hash } from "lucide-react"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { CabecalhoDetalhe, Campo, Campos, ListaAnexos, Resumo, Secao, Selo, TextoLongo, Voltar, classeDetalhe, formatarData } from "@/components/portal/detalhe"
import { StructuredData } from "@/components/portal/structured-data"
import { getConvenioDetalhe } from "@/lib/site-data"

export const dynamic = "force-dynamic"
interface PageProps { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: PageProps) { const item = await getConvenioDetalhe((await params).id); return item ? { title: `Convênio ${item.numero}/${item.ano}`, description: item.objeto.slice(0, 150) } : { title: "Convênio não encontrado" } }
export default async function ConvenioDetalhe({ params }: PageProps) {
  const item = await getConvenioDetalhe((await params).id); if (!item) notFound()
  const percentual = item.valorTotal > 0 ? ((item.valorExecutado || 0) / item.valorTotal) * 100 : 0
  const voltar = `/convenios?ano=${item.ano}`
  return <div className={classeDetalhe('convenios')}>
    <StructuredData type="webpage" data={{ title: `Convênio ${item.numero}/${item.ano}`, description: item.objeto, url: `/convenios/${item.id}` }} />
    <Breadcrumbs items={[{ label: "Transparência", href: "/" }, { label: "Convênios", href: voltar }, { label: item.numero }]} /><Voltar href={voltar}>Voltar para os convênios de {item.ano}</Voltar>
    <CabecalhoDetalhe
      categoria="Convênio"
      icone={<HandCoins aria-hidden />}
      titulo={`Convênio ${item.numero}/${item.ano}`}
      selos={<><Selo tom="sucesso">{item.status.replaceAll("_", " ")}</Selo>{item.tipo && <Selo>{item.tipo}</Selo>}</>}
      destaque={item.concedente}
      meta={[
        { icone: <Hash />, texto: item.numeroProcesso && `Processo ${item.numeroProcesso}` },
        { icone: <CalendarDays />, texto: `Vigência ${formatarData(item.dataInicioVigencia)}${item.dataFimVigencia ? ` a ${formatarData(item.dataFimVigencia)}` : ''}` },
        { icone: <Building2 />, texto: item.convenente },
      ]}
    >
      <TextoLongo rotulo="Objeto" texto={item.objeto} />
    </CabecalhoDetalhe>
    <Resumo itens={[
      { rotulo: "Valor total", valor: item.valorTotal },
      { rotulo: "Repasse", valor: item.valorRepasse },
      { rotulo: "Contrapartida", valor: item.valorContrapartida },
      { rotulo: "Executado", valor: item.valorExecutado, tom: "positivo", progresso: percentual, detalhe: `${percentual.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do total` },
    ]} />
    <Secao titulo="Dados do convênio" icone={<HandCoins />}><Campos><Campo rotulo="Número do processo" valor={item.numeroProcesso} /><Campo rotulo="Concedente" valor={item.concedente} /><Campo rotulo="CNPJ do concedente" valor={item.concedenteCnpj} /><Campo rotulo="Convenente" valor={item.convenente} /><Campo rotulo="Início da vigência" valor={formatarData(item.dataInicioVigencia)} /><Campo rotulo="Fim da vigência" valor={item.dataFimVigencia ? formatarData(item.dataFimVigencia) : null} /><Campo rotulo="Origem do registro" valor={item.fonte} /><Campo rotulo="Plataforma" valor={item.linkPlataforma ? <a href={item.linkPlataforma} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-digital hover:underline">Acessar <ExternalLink className="h-3.5 w-3.5" /></a> : null} /></Campos></Secao>
    <ListaAnexos anexos={item.anexos} />
  </div>
}
