import { Suspense } from "react"
import { Metadata } from "next"
import { Users } from "lucide-react"
import { PageSkeleton } from "@/components/ui/skeletons"
import { getServidoresCompetencias, getServidoresDashboard, getServidoresOpcoesFiltros, getServidoresPage, parsePaginationParams } from "@/lib/site-data"
import { FilterBar } from "@/components/portal/filter-bar"
import { Breadcrumbs } from "@/components/portal/breadcrumbs"
import { StructuredData } from "@/components/portal/structured-data"
import { CompactPageTitle } from "@/components/portal/compact-page-title"
import { ServidoresContent } from "./servidores-client"
import { ServidoresTabs } from "./servidores-tabs"

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ q?: string; ano?: string; mes?: string; vinculo?: string; lotacao?: string; orgao?: string; cargo?: string; ordenar?: string; ordem?: string; page?: string; limit?: string }>
}

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]

function referenciaAtual() {
  const partes = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Manaus', year: 'numeric', month: 'numeric' }).formatToParts(new Date())
  return {
    ano: Number(partes.find((parte) => parte.type === 'year')?.value),
    mes: Number(partes.find((parte) => parte.type === 'month')?.value),
  }
}

async function ServidoresWrapper({ searchParams, currentYear, currentMonth, competenciaMaisRecente }: PageProps & { currentYear: number; currentMonth: number; competenciaMaisRecente: boolean }) {
  const params = await searchParams
  const filters = {
    anoReferencia: currentYear,
    mesReferencia: currentMonth,
    search: params.q || undefined,
    vinculo: params.vinculo || undefined,
    lotacao: params.lotacao || undefined,
    orgao: params.orgao || undefined,
    cargo: params.cargo || undefined,
    ordenar: params.ordenar || undefined,
    ordem: params.ordem || undefined,
  }
  const [servidoresPage, dashboard] = await Promise.all([
    getServidoresPage(filters, parsePaginationParams(params)),
    getServidoresDashboard(filters),
  ])

  return <ServidoresContent servidores={servidoresPage.data} dashboard={dashboard} currentYear={currentYear} currentMonth={currentMonth} competenciaMaisRecente={competenciaMaisRecente} pagination={servidoresPage.pagination} />
}

export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<{ q?: string; ano?: string; mes?: string; vinculo?: string; lotacao?: string; orgao?: string; cargo?: string; ordenar?: string; ordem?: string; page?: string; limit?: string }>
}): Promise<Metadata> {
  const params = await searchParams
  const baseTitle = "Servidores Públicos"
  const title = params.q || params.vinculo ? `${baseTitle} - Busca` : baseTitle

  return {
    title,
    description: "Quadro de pessoal e remuneração dos servidores municipais. Transparência360 - Portal de Transparência Pública.",
  }
}

export default async function Servidores({ searchParams }: PageProps) {
  const atual = referenciaAtual()
  const params = await searchParams
  const competencias = await getServidoresCompetencias()
  const anoSolicitado = parseInt(params.ano || String(atual.ano))
  const competenciaPadrao = competencias.find((item) => item.anoReferencia === anoSolicitado) ?? competencias[0]
  const anoSelecionado = params.ano ? anoSolicitado : (competenciaPadrao?.anoReferencia ?? atual.ano)
  const mesSelecionado = params.mes ? parseInt(params.mes) : (competenciaPadrao?.mesReferencia ?? atual.mes)
  const competenciaMaisRecente = !params.mes && (anoSelecionado !== atual.ano || mesSelecionado !== atual.mes)
  const opcoes = await getServidoresOpcoesFiltros(anoSelecionado, mesSelecionado)
  const years = [...new Set([atual.ano, ...competencias.map((item) => item.anoReferencia).filter((ano): ano is number => ano !== null)])].sort((a, b) => b - a)

  return (
    <div className="portal-page portal-page--servidores container mx-auto px-3 py-5 sm:px-4 sm:py-8">
      <Breadcrumbs
        items={[
          { label: "Início", href: "/" },
          { label: "Servidores Públicos", href: "/servidores" }
        ]}
      />

      <StructuredData
        type="webpage"
        data={{
          title: "Servidores Públicos",
          description: "Quadro de pessoal e remuneração dos servidores municipais.",
          url: "/servidores",
          breadcrumbs: [
            { name: "Início", url: "/" },
            { name: "Servidores Públicos", url: "/servidores" }
          ]
        }}
      />

      <ServidoresTabs ativo="servidores" ano={anoSelecionado} mes={mesSelecionado} />

      <FilterBar
        page="servidores"
        years={years}
        statuses={opcoes.vinculos.map(({ value, label }) => ({ value, label }))}
        statusLabel="Vínculo"
        extras={[{
          param: 'mes',
          label: 'Mês',
          defaultValue: String(mesSelecionado),
          options: MESES.map((label, indice) => ({ value: String(indice + 1), label })),
        }, {
          param: 'orgao', label: 'Secretaria', options: opcoes.orgaos.map((valor) => ({ value: valor, label: valor })),
        }, {
          param: 'cargo', label: 'Pesquisar cargo', placeholder: 'Digite o cargo...', searchable: true, options: opcoes.cargos.map((valor) => ({ value: valor, label: valor })),
        }, {
          param: 'lotacao', label: 'Lotação', options: opcoes.lotacoes.map((valor) => ({ value: valor, label: valor })),
        }]}
        leading={<CompactPageTitle icon={<Users className="h-5 w-5" />} title="Servidores" description="Quadro de pessoal municipal" />}
        searchPlaceholder="Buscar por nome, cargo, lotação, secretaria ou vínculo..."
      />

      <Suspense fallback={<PageSkeleton />}>
        <ServidoresWrapper searchParams={searchParams} currentYear={anoSelecionado} currentMonth={mesSelecionado} competenciaMaisRecente={competenciaMaisRecente} />
      </Suspense>
    </div>
  )
}
