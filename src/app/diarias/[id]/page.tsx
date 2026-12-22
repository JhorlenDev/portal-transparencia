import Link from "next/link"
import { notFound } from "next/navigation"
import { BriefcaseBusiness, CalendarDays, FileText, Hash, Plane } from "lucide-react"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { StructuredData } from "@/components/portal/structured-data"
import { CabecalhoDetalhe, Campo, Campos, Resumo, Secao, TextoLongo, Voltar, classeDetalhe, formatarData, formatarMoeda } from "@/components/portal/detalhe"
import { getDiariaDetalhe } from "@/lib/site-data"

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

type Diaria = NonNullable<Awaited<ReturnType<typeof getDiariaDetalhe>>>

function titulo(diaria: Diaria): string {
  return `Diária de ${diaria.favorecido}`
}

export async function generateMetadata({ params }: PageProps) {
  const diaria = await getDiariaDetalhe((await params).id)
  if (!diaria) return { title: "Diária não encontrada | Portal da Transparência" }
  return {
    title: `${titulo(diaria)} (${formatarData(diaria.data)}) | Portal da Transparência`,
    description: `${formatarMoeda(diaria.valor)} pagos em diárias a ${diaria.favorecido}${diaria.cargo ? `, ${diaria.cargo}` : ''}.`,
  }
}

export default async function DiariaDetalhe({ params }: PageProps) {
  const diaria = await getDiariaDetalhe((await params).id)
  if (!diaria) notFound()

  const valorPorDiaria = diaria.quantidade ? diaria.valor / diaria.quantidade : null
  const voltar = `/diarias?ano=${diaria.exercicio}`

  return (
    <div className={classeDetalhe('diarias')}>
      <StructuredData
        type="webpage"
        data={{
          title: titulo(diaria),
          description: `${titulo(diaria)} - ${formatarMoeda(diaria.valor)}`,
          url: `/diarias/${diaria.id}`,
          breadcrumbs: [
            { name: "Home", url: "/" },
            { name: "Diárias", url: "/diarias" },
            { name: titulo(diaria), url: `/diarias/${diaria.id}` },
          ]
        }}
      />

      <Breadcrumbs items={[
        { label: "Transparência", href: "/" },
        { label: "Diárias", href: voltar },
        { label: titulo(diaria) },
      ]} />

      <Voltar href={voltar}>Voltar para as diárias de {diaria.exercicio}</Voltar>

      <CabecalhoDetalhe
        categoria="Diária"
        icone={<Plane aria-hidden />}
        titulo={diaria.favorecido}
        meta={[
          { icone: <BriefcaseBusiness />, texto: diaria.cargo },
          { icone: <Hash />, texto: diaria.cpf && `CPF ${diaria.cpf}` },
          { icone: <CalendarDays />, texto: `Paga em ${formatarData(diaria.data)}` },
        ]}
      >
        <TextoLongo rotulo="Motivo da viagem" texto={diaria.descricao} />
      </CabecalhoDetalhe>

      <Resumo itens={[
        { rotulo: "Valor pago", valor: diaria.valor, tom: "positivo", detalhe: diaria.valorAnulado ? `anulado ${formatarMoeda(Math.abs(diaria.valorAnulado))}` : undefined },
        { rotulo: "Quantidade", valor: diaria.quantidade !== null ? `${diaria.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} diária${diaria.quantidade === 1 ? '' : 's'}` : 'Não informada', tom: diaria.quantidade !== null ? 'padrao' : 'suave' },
        valorPorDiaria !== null && { rotulo: "Valor por diária", valor: valorPorDiaria },
      ]} />

      <Secao titulo="Dados do pagamento" icone={<FileText />}>
        <Campos>
          <Campo rotulo="Órgão" valor={diaria.orgaoNome} />
          <Campo rotulo="Unidade" valor={diaria.unidadeNome !== diaria.orgaoNome ? diaria.unidadeNome : null} />
          <Campo rotulo="Elemento de despesa" valor={diaria.elementoDespesa} />
          <Campo
            rotulo="Empenho"
            valor={diaria.empenho
              ? <Link href={`/despesas/${diaria.empenho.id}`} className="text-digital hover:underline">{diaria.empenho.numeroEmpenho}/{diaria.empenho.exercicio}</Link>
              : diaria.numeroEmpenho}
          />
          <Campo rotulo="Total pago no empenho" valor={diaria.empenho ? formatarMoeda(diaria.empenho.valorPago) : null} />
        </Campos>
      </Secao>
    </div>
  )
}
