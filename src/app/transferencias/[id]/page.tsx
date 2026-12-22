import { notFound } from "next/navigation"
import { ArrowLeftRight, ArrowRight, Building2, CalendarDays } from "lucide-react"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { CabecalhoDetalhe, Campo, Campos, Resumo, Secao, Voltar, classeDetalhe, formatarData, formatarMoeda } from "@/components/portal/detalhe"
import { StructuredData } from "@/components/portal/structured-data"
import { getTransferenciaDetalhe } from "@/lib/site-data"

export const dynamic = "force-dynamic"
interface PageProps { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: PageProps) { const item = await getTransferenciaDetalhe((await params).id); return item ? { title: `Transferência para ${item.entidadeRecebedora}`, description: `${formatarMoeda(item.valorRepasse)} repassados em ${item.exercicio}.` } : { title: "Transferência não encontrada" } }
export default async function TransferenciaDetalhe({ params }: PageProps) {
  const item = await getTransferenciaDetalhe((await params).id); if (!item) notFound()
  const liquido = item.valorRepasse - (item.valorDevolucao || 0); const voltar = `/transferencias?ano=${item.exercicio}`
  return <div className={classeDetalhe('transferencias')}>
    <StructuredData type="webpage" data={{ title: `Transferência para ${item.entidadeRecebedora}`, description: `${item.entidadePagadora} para ${item.entidadeRecebedora}`, url: `/transferencias/${item.id}` }} />
    <Breadcrumbs items={[{ label: "Transparência", href: "/" }, { label: "Transferências", href: voltar }, { label: item.entidadeRecebedora }]} /><Voltar href={voltar}>Voltar para as transferências de {item.exercicio}</Voltar>
    <CabecalhoDetalhe
      categoria="Transferência entre entidades"
      icone={<ArrowLeftRight aria-hidden />}
      titulo={item.entidadeRecebedora}
      destaque={<span className="inline-flex flex-wrap items-center gap-1.5 text-[13px] font-normal text-slate-600">{item.entidadePagadora}<ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden /><span className="font-medium text-slate-800">{item.entidadeRecebedora}</span></span>}
      meta={[{ icone: <CalendarDays />, texto: item.data ? formatarData(item.data) : null }]}
    />
    <Resumo itens={[
      { rotulo: "Valor repassado", valor: item.valorRepasse },
      { rotulo: "Devolução", valor: item.valorDevolucao, tom: item.valorDevolucao ? 'negativo' : 'suave' },
      { rotulo: "Valor líquido", valor: liquido, tom: "positivo" },
    ]} />
    <Secao titulo="Dados da transferência" icone={<Building2 />}><Campos><Campo rotulo="Entidade pagadora" valor={item.entidadePagadora} /><Campo rotulo="CNPJ da pagadora" valor={item.cnpjPagadora} /><Campo rotulo="Entidade recebedora" valor={item.entidadeRecebedora} /><Campo rotulo="CNPJ da recebedora" valor={item.cnpjRecebedora} /><Campo rotulo="Exercício" valor={item.exercicio} /><Campo rotulo="Mês" valor={item.mes ? String(item.mes).padStart(2, "0") : null} /><Campo rotulo="Data" valor={item.data ? formatarData(item.data) : null} /><Campo rotulo="Valor previsto" valor={item.valorPrevisto !== null ? formatarMoeda(item.valorPrevisto) : null} /><Campo rotulo="Origem do registro" valor={item.fonte} /></Campos></Secao>
  </div>
}
