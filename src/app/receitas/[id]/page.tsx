import { notFound } from "next/navigation"
import { CalendarDays, Hash, Layers3, TrendingUp } from "lucide-react"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { CabecalhoDetalhe, Campo, Campos, ListaAnexos, Resumo, Secao, Selo, Voltar, classeDetalhe, formatarMoeda } from "@/components/portal/detalhe"
import { StructuredData } from "@/components/portal/structured-data"
import { getReceitaDetalhe } from "@/lib/site-data"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

type Receita = NonNullable<Awaited<ReturnType<typeof getReceitaDetalhe>>>

function percentual(receita: Receita) {
  return receita.valorPrevisto > 0 ? (receita.valorArrecadado / receita.valorPrevisto) * 100 : 0
}

export async function generateMetadata({ params }: PageProps) {
  const receita = await getReceitaDetalhe((await params).id)
  if (!receita) return { title: "Receita não encontrada | Portal da Transparência" }
  return {
    title: `${receita.naturezaReceita} | Receitas Públicas`,
    description: `Receita ${receita.codigoNatureza} de ${receita.exercicio}: ${formatarMoeda(receita.valorArrecadado)} arrecadados.`,
  }
}

export default async function ReceitaDetalhe({ params }: PageProps) {
  const receita = await getReceitaDetalhe((await params).id)
  if (!receita) notFound()

  const realizacao = percentual(receita)
  const previsaoAtualizada = receita.valorPrevistoAtualizado ?? receita.valorPrevisto

  return (
    <div className={classeDetalhe('receitas')}>
      <StructuredData type="webpage" data={{
        title: receita.naturezaReceita,
        description: `Detalhes da receita pública ${receita.codigoNatureza} do exercício de ${receita.exercicio}.`,
        url: `/receitas/${receita.id}`,
        breadcrumbs: [{ name: "Home", url: "/" }, { name: "Receitas", url: "/receitas" }, { name: receita.codigoNatureza, url: `/receitas/${receita.id}` }],
      }} />

      <Breadcrumbs items={[{ label: "Transparência", href: "/" }, { label: "Receitas", href: "/receitas" }, { label: receita.codigoNatureza }]} />
      <Voltar href={`/receitas?ano=${receita.exercicio}`}>Voltar para as receitas de {receita.exercicio}</Voltar>

      <CabecalhoDetalhe
        categoria="Receita pública"
        icone={<TrendingUp aria-hidden />}
        titulo={receita.naturezaReceita}
        selos={receita.tipoReceita ? <Selo>{receita.tipoReceita}</Selo> : undefined}
        meta={[
          { icone: <Hash />, texto: <span className="font-mono">{receita.codigoNatureza}</span> },
          { icone: <CalendarDays />, texto: `Exercício de ${receita.exercicio}` },
        ]}
      />

      <Resumo itens={[
        { rotulo: "Previsão inicial", valor: receita.valorPrevisto, detalhe: previsaoAtualizada !== receita.valorPrevisto ? `atualizada ${formatarMoeda(previsaoAtualizada)}` : undefined },
        { rotulo: "Arrecadado", valor: receita.valorArrecadado, tom: "positivo", detalhe: receita.valorArrecadadoPeriodo !== null ? `no período ${formatarMoeda(receita.valorArrecadadoPeriodo)}` : undefined },
        { rotulo: "Realização", valor: receita.valorPrevisto > 0 ? `${realizacao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "Sem previsão", tom: receita.valorPrevisto > 0 ? "destaque" : "suave", progresso: receita.valorPrevisto > 0 ? realizacao : undefined },
      ]} />

      <Secao titulo="Classificação da receita" icone={<Layers3 />}>
        <Campos>
          <Campo rotulo="Código da natureza" valor={receita.codigoNatureza} />
          <Campo rotulo="Categoria econômica" valor={receita.categoriaEconomica} />
          <Campo rotulo="Tipo de receita" valor={receita.tipoReceita} />
          <Campo rotulo="Fonte do recurso" valor={[receita.fonteRecurso, receita.fonteRecursoNome].filter(Boolean).join(" - ")} />
          <Campo rotulo="Mês de referência" valor={receita.mes ? receita.mes.toString().padStart(2, "0") : null} />
          <Campo rotulo="Nível contábil" valor={receita.nivel} />
          <Campo rotulo="Previsão atualizada" valor={formatarMoeda(previsaoAtualizada)} />
          <Campo rotulo="Arrecadado no período" valor={receita.valorArrecadadoPeriodo !== null ? formatarMoeda(receita.valorArrecadadoPeriodo) : null} />
          <Campo rotulo="Origem do registro" valor={<span className="capitalize">{receita.fonte}</span>} />
        </Campos>
      </Secao>

      <ListaAnexos anexos={receita.anexos} />
    </div>
  )
}
