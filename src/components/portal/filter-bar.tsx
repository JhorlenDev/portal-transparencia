"use client"

import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { Search, X, Loader2, Download, FileSpreadsheet, FileJson, ChevronDown, SlidersHorizontal } from "lucide-react"
import { useState, useEffect, useCallback, useRef, useTransition } from "react"
import type { ReactNode } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"

interface FilterOption {
  value: string
  label: string
}

/**
 * Filtro especifico de uma pagina, guardado na URL em `param`. Com `options` vira uma lista;
 * sem, um campo de texto aplicado com Enter ou ao sair do campo.
 */
export interface ExtraFilter {
  param: string
  label: string
  options?: FilterOption[]
  placeholder?: string
  defaultValue?: string
  searchable?: boolean
  /** Fica em "Mais filtros" (e no painel "Filtros" do celular), fora da linha principal. */
  avancado?: boolean
}

interface FilterBarProps {
  page: "despesas" | "receitas" | "licitacoes" | "contratos" | "servidores" | "convenios" | "diarias" | "transferencias"
  years?: number[]
  categories?: FilterOption[]
  statuses?: FilterOption[]
  statusLabel?: string
  extras?: ExtraFilter[]
  searchPlaceholder?: string
  onExport?: (params: URLSearchParams) => void
  isLoading?: boolean
  leading?: ReactNode
}

const DEFAULT_YEARS = () => {
  const currentYear = new Date().getFullYear()
  return [currentYear]
}

const FORMATOS_EXPORTACAO = [
  { formato: "xlsx", rotulo: "Planilha (XLSX)", icone: FileSpreadsheet },
  { formato: "csv", rotulo: "CSV", icone: FileSpreadsheet },
  { formato: "json", rotulo: "JSON", icone: FileJson },
] as const

const SELECT_CLASS = "px-3 py-2 border border-border-subtle rounded-lg text-sm text-text-primary bg-white focus:outline-none focus:border-digital focus:ring-2 focus:ring-digital/20"

export function FilterBar({
  page,
  years = DEFAULT_YEARS(),
  categories = [],
  statuses = [],
  statusLabel = "Status",
  extras = [],
  searchPlaceholder = "Buscar...",
  onExport,
  isLoading = false,
  leading,
}: FilterBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const statusParam = page === 'servidores' ? 'vinculo' : 'status'
  // Em servidores so o mes fica na linha principal; nas outras paginas, o que a pagina marcar.
  const ehAvancado = (extra: ExtraFilter) => extra.avancado ?? (page === 'servidores' && extra.param !== 'mes')
  // Layout compacto: no celular os filtros vao para um painel recolhivel e aparecem as etiquetas.
  const compacto = page === 'servidores' || extras.some(ehAvancado)
  
  const [search, setSearch] = useState(searchParams.get("q") || "")
  const [ano, setAno] = useState(searchParams.get("ano") || years[0]?.toString() || "")
  const [categoria, setCategoria] = useState(searchParams.get("categoria") || "")
  const [status, setStatus] = useState(searchParams.get(statusParam) || "")
  const [valoresExtras, setValoresExtras] = useState<Record<string, string>>(() =>
    Object.fromEntries(extras.map((e) => [e.param, searchParams.get(e.param) || e.defaultValue || ""]))
  )
  const [isFiltering, setIsFiltering] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [menuExportacao, setMenuExportacao] = useState(false)
  // Abre "Mais filtros" de saida quando a URL ja traz algum deles.
  const [filtrosAvancados, setFiltrosAvancados] = useState(() => extras.some((e) => ehAvancado(e) && searchParams.get(e.param)))
  const menuRef = useRef<HTMLDivElement>(null)
  const campoBuscaRef = useRef<HTMLInputElement>(null)
  const [isPending, startTransition] = useTransition()

  // Buscas que este componente mandou para a URL e ainda podem chegar como navegação.
  // Uma mudança de `q` fora delas (voltar do navegador, link) é refletida no campo; as nossas
  // são ignoradas, para não apagar o que a pessoa continuou digitando.
  const qDaUrl = searchParams.get('q') || ''
  const ultimaBuscaEnviada = useRef(qDaUrl)
  const buscasEmTransito = useRef(new Set<string>([qDaUrl]))
  const registrarBusca = (termo: string) => {
    ultimaBuscaEnviada.current = termo
    buscasEmTransito.current.add(termo)
  }

  const applyFilters = useCallback((next?: Partial<{ search: string; ano: string; categoria: string; status: string; extras: Record<string, string> }>) => {
    setIsFiltering(true)
    const params = new URLSearchParams()
    const nextSearch = next?.search ?? search
    const nextAno = next?.ano ?? ano
    const nextCategoria = next?.categoria ?? categoria
    const nextStatus = next?.status ?? status
    const nextExtras = next?.extras ?? valoresExtras

    registrarBusca(nextSearch.trim())
    if (nextSearch.trim()) params.set("q", nextSearch.trim())
    if (nextAno) params.set("ano", nextAno)
    if (nextCategoria) params.set("categoria", nextCategoria)
    if (nextStatus) params.set(statusParam, nextStatus)
    for (const param of ['fase', 'ordenar', 'ordem']) {
      const valor = searchParams.get(param)
      if (valor) params.set(param, valor)
    }
    for (const [param, valor] of Object.entries(nextExtras)) {
      if (valor.trim()) params.set(param, valor.trim())
    }
    
    const queryString = params.toString()
    startTransition(() => {
      router.push(queryString ? `${pathname}?${queryString}` : pathname)
    })
    setIsFiltering(false)
  }, [search, ano, categoria, status, valoresExtras, pathname, router, searchParams, statusParam])

  // Busca enquanto digita (debounce). Compara com a última busca enviada, e não com a URL,
  // que só muda quando a navegação termina.
  useEffect(() => {
    const termo = search.trim()
    if (termo === ultimaBuscaEnviada.current) return
    const timeout = setTimeout(() => applyFilters({ search: termo }), 350)
    return () => clearTimeout(timeout)
  }, [search, applyFilters])

  useEffect(() => {
    if (buscasEmTransito.current.has(qDaUrl)) {
      if (qDaUrl === ultimaBuscaEnviada.current) buscasEmTransito.current = new Set([qDaUrl])
      return
    }
    buscasEmTransito.current = new Set([qDaUrl])
    ultimaBuscaEnviada.current = qDaUrl
    // Sincroniza com a URL (fonte externa) só quando a navegação não veio deste campo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSearch(qDaUrl)
  }, [qDaUrl])

  useEffect(() => {
    if (!menuExportacao) return
    const fechar = (evento: MouseEvent | KeyboardEvent) => {
      if (evento instanceof KeyboardEvent ? evento.key === "Escape" : !menuRef.current?.contains(evento.target as Node)) {
        setMenuExportacao(false)
      }
    }
    document.addEventListener("mousedown", fechar)
    document.addEventListener("keydown", fechar)
    return () => {
      document.removeEventListener("mousedown", fechar)
      document.removeEventListener("keydown", fechar)
    }
  }, [menuExportacao])

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value)
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      if (search.trim() !== ultimaBuscaEnviada.current) applyFilters({ search })
    } else if (e.key === "Escape" && search) {
      e.preventDefault()
      limparBusca()
    }
  }

  const limparBusca = () => {
    setSearch("")
    if (ultimaBuscaEnviada.current) applyFilters({ search: "" })
    campoBuscaRef.current?.focus()
  }

  const handleAnoChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setAno(e.target.value)
    const params = new URLSearchParams(searchParams.toString())
    if (e.target.value) {
      params.set("ano", e.target.value)
    } else {
      params.delete("ano")
    }
    // A busca e o status/vínculo valem para qualquer ano e continuam aplicados.
    const termo = search.trim()
    registrarBusca(termo)
    if (termo) params.set("q", termo)
    else params.delete("q")
    params.delete("categoria")
    params.delete("page")
    // As opcoes dos filtros extras (ex.: orgaos) mudam de um ano para outro.
    for (const extra of extras) params.delete(extra.param)
    setValoresExtras(Object.fromEntries(extras.map((e) => [e.param, e.defaultValue || ""])))
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`)
    })
  }

  const handleCategoriaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCategoria = e.target.value
    setCategoria(nextCategoria)
    applyFilters({ categoria: nextCategoria })
  }

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextStatus = e.target.value
    setStatus(nextStatus)
    applyFilters({ status: nextStatus })
  }

  const alterarExtra = (param: string, valor: string, aplicar: boolean) => {
    const proximos = { ...valoresExtras, [param]: valor }
    setValoresExtras(proximos)
    if (aplicar) applyFilters({ extras: proximos })
  }

  const aplicarTextoExtra = (param: string) => {
    if ((valoresExtras[param] || "").trim() !== (searchParams.get(param) || "")) applyFilters()
  }

  const clearFilters = () => {
    setShowClearConfirm(false)
    registrarBusca("")
    setSearch("")
    setAno(years[0]?.toString() || "")
    setCategoria("")
    setStatus("")
    setValoresExtras(Object.fromEntries(extras.map((e) => [e.param, e.defaultValue || ""])))
    startTransition(() => {
      router.push(pathname)
    })
  }

  const handleExport = (formato: string) => {
    setMenuExportacao(false)
    const params = new URLSearchParams()
    if (search) params.set("q", search)
    if (ano) params.set("ano", ano)
    if (categoria) params.set("categoria", categoria)
    if (status) params.set(statusParam, status)
    const fase = searchParams.get("fase")
    if (fase) params.set("fase", fase)
    for (const [param, valor] of Object.entries(valoresExtras)) {
      if (valor.trim()) params.set(param, valor.trim())
    }
    params.set("format", formato)
    
    if (onExport) {
      onExport(params)
    } else {
      window.location.assign(`/api/export?type=${page}&${params.toString()}`)
    }
  }

  const hasFilters = search || categoria || status || extras.some((extra) => {
    const valor = (valoresExtras[extra.param] || '').trim()
    return valor && valor !== (extra.defaultValue || '')
  })
  const extrasPrincipais = extras.filter((extra) => !ehAvancado(extra))
  const extrasAvancados = extras.filter(ehAvancado)
  const avancadosAtivos = extrasAvancados.filter((extra) => (searchParams.get(extra.param) || '').trim()).length
  /** `emGrade`: dentro do painel de filtros, ocupa a celula inteira e ganha um rotulo acima. */
  const renderExtra = (extra: ExtraFilter, emGrade = false) => {
    const campo = renderCampoExtra(extra, emGrade)
    if (!emGrade) return campo
    const ehTexto = !extra.options || extra.searchable
    return (
      <label key={extra.param} className={`flex min-w-0 flex-col gap-1 ${ehTexto ? 'col-span-2 sm:col-span-1' : ''}`}>
        <span className="truncate text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">{extra.label}</span>
        {campo}
      </label>
    )
  }
  const renderCampoExtra = (extra: ExtraFilter, emGrade: boolean) => extra.options && !extra.searchable ? (
    <select
      key={extra.param}
      value={valoresExtras[extra.param] || ""}
      onChange={(e) => alterarExtra(extra.param, e.target.value, true)}
      aria-label={extra.label}
      className={emGrade
        ? `${SELECT_CLASS} h-9 w-full min-w-0 truncate text-[13px] ${valoresExtras[extra.param] ? 'border-digital/40 bg-blue-50/40 font-semibold text-institutional' : ''}`
        : `${SELECT_CLASS} h-10 min-w-[130px] max-w-full flex-1 sm:max-w-[15rem]`}
    >
      <option value="">{emGrade ? 'Todos' : extra.label}</option>
      {extra.options.map((opcao) => <option key={opcao.value} value={opcao.value}>{opcao.label}</option>)}
    </select>
  ) : (
    <div key={extra.param} className={emGrade ? 'relative w-full min-w-0' : 'relative min-w-[150px] flex-1 sm:max-w-[15rem]'}>
    <Input
      type="search"
      value={valoresExtras[extra.param] || ""}
      placeholder={extra.placeholder ?? extra.label}
      aria-label={extra.label}
      onChange={(e) => alterarExtra(extra.param, e.target.value, false)}
      onKeyDown={(e) => { if (e.key === "Enter") aplicarTextoExtra(extra.param) }}
      onBlur={() => aplicarTextoExtra(extra.param)}
      list={extra.options ? `opcoes-${page}-${extra.param}` : undefined}
      autoComplete="off"
      className={emGrade ? 'h-9 w-full text-[13px]' : 'h-10 w-full'}
    />
    {extra.options && <datalist id={`opcoes-${page}-${extra.param}`}>{extra.options.map((opcao) => <option key={opcao.value} value={opcao.value}>{opcao.label}</option>)}</datalist>}
    </div>
  )

  const removerFiltro = (tipo: 'q' | 'ano' | 'categoria' | 'status' | 'extra', param?: string) => {
    if (tipo === 'q') { limparBusca(); return }
    if (tipo === 'categoria') { setCategoria(''); applyFilters({ categoria: '' }); return }
    if (tipo === 'status') { setStatus(''); applyFilters({ status: '' }); return }
    if (tipo === 'ano') { const padrao = years[0]?.toString() || ''; setAno(padrao); applyFilters({ ano: padrao }); return }
    if (param) alterarExtra(param, '', true)
  }
  const tags: Array<{ id: string; label: string; tipo: 'q' | 'ano' | 'categoria' | 'status' | 'extra'; param?: string }> = [
    ...(search ? [{ id: 'q', label: `Busca: ${search}`, tipo: 'q' as const }] : []),
    ...(ano ? [{ id: 'ano', label: ano, tipo: 'ano' as const }] : []),
    ...(categoria ? [{ id: 'categoria', label: categories.find((item) => item.value === categoria)?.label || categoria, tipo: 'categoria' as const }] : []),
    ...(status ? [{ id: 'status', label: statuses.find((item) => item.value === status)?.label || status, tipo: 'status' as const }] : []),
    ...extras.flatMap((extra) => {
      const valor = valoresExtras[extra.param]
      if (!valor) return []
      return [{ id: extra.param, label: extra.options?.find((item) => item.value === valor)?.label || valor, tipo: 'extra' as const, param: extra.param }]
    }),
  ]

  return (
    <>
      <div className={`portal-filter-bar mb-5 rounded-2xl bg-white p-2.5 shadow-[0_8px_28px_rgba(18,52,91,0.07)] sm:p-3 ${compacto ? 'portal-filter-bar--compacto' : ''}`}>
        <div className="flex flex-wrap items-center gap-2.5 md:flex-nowrap">
          {leading && <div className="order-1 min-w-0 flex-1 md:flex-none md:shrink-0 md:border-r md:border-border-subtle md:pr-4">{leading}</div>}
          <div className="portal-filter-fields order-3 flex w-full flex-wrap gap-2 md:order-2 md:w-auto md:flex-1">
            <div className={`portal-filter-search group relative min-w-[220px] flex-1 rounded-xl bg-slate-100/90 transition-all focus-within:bg-white ${compacto ? 'focus-within:shadow-[0_5px_16px_rgba(18,52,91,0.10)]' : 'focus-within:shadow-[inset_0_0_0_1px_rgba(22,119,184,0.32),0_6px_18px_rgba(18,52,91,0.07)]'}`}>
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-digital transition-transform group-focus-within:scale-110" aria-hidden="true" />
              <Input
                ref={campoBuscaRef}
                type="search"
                enterKeyHint="search"
                placeholder={searchPlaceholder}
                value={search}
                onChange={handleSearchChange}
                onKeyDown={handleSearchKeyDown}
                aria-label={searchPlaceholder}
                autoComplete="off"
                className="h-10 border-0 bg-transparent pl-10 pr-16 shadow-none outline-none placeholder:text-slate-500 focus-visible:border-0 focus-visible:!outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&::-webkit-search-cancel-button]:hidden"
              />
              {(isFiltering || isPending || isLoading) && (
                <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-digital" aria-label="Filtrando" />
              )}
              {search && !(isFiltering || isPending || isLoading) && (
                <button
                  type="button"
                  onClick={limparBusca}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 transition hover:bg-white hover:text-red-600"
                  aria-label="Limpar busca"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {compacto && <details className="portal-mobile-filter-details w-full md:hidden">
              <summary className="flex h-9 cursor-pointer list-none items-center justify-between rounded-lg bg-slate-50 px-3 text-xs font-bold text-slate-600 [&::-webkit-details-marker]:hidden"><span className="inline-flex items-center gap-1.5"><SlidersHorizontal className="h-3.5 w-3.5" />Filtros</span><ChevronDown className="portal-mobile-filter-chevron h-4 w-4 transition-transform" /></summary>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <select value={ano} onChange={handleAnoChange} aria-label="Selecionar ano" className={`${SELECT_CLASS} h-9 min-w-0 text-xs`}>{years.map((year) => <option key={year} value={year}>{year}</option>)}</select>
                {statuses.length > 0 && <select value={status} onChange={handleStatusChange} aria-label={`Selecionar ${statusLabel.toLocaleLowerCase('pt-BR')}`} className={`${SELECT_CLASS} h-9 min-w-0 text-xs`}><option value="">{statusLabel}</option>{statuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>}
                {categories.length > 0 && <select value={categoria} onChange={handleCategoriaChange} aria-label="Selecionar categoria" className={`${SELECT_CLASS} col-span-2 h-9 min-w-0 text-xs`}><option value="">Categoria</option>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>}
                <div className="col-span-2 grid grid-cols-2 gap-x-1.5 gap-y-2 pt-1">{extras.map((extra) => renderExtra(extra, true))}</div>
              </div>
            </details>}

            <select
              value={ano}
              onChange={handleAnoChange}
              aria-label="Selecionar ano"
              className={`${SELECT_CLASS} h-10 min-w-[92px] ${compacto ? 'hidden md:block' : ''}`}
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>

            {categories.length > 0 && (
              <select
                value={categoria}
                onChange={handleCategoriaChange}
                aria-label="Selecionar categoria"
                className={`${SELECT_CLASS} h-10 min-w-[140px] ${compacto ? 'hidden md:block' : ''}`}
              >
                <option value="">Categoria</option>
                {categories.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            )}

            {statuses.length > 0 && (
              <select
                value={status}
                onChange={handleStatusChange}
                aria-label={`Selecionar ${statusLabel.toLocaleLowerCase('pt-BR')}`}
                className={`${SELECT_CLASS} h-10 min-w-[130px] ${compacto ? 'hidden md:block' : ''}`}
              >
                <option value="">{statusLabel}</option>
                {statuses.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}

            <div className={compacto ? 'hidden md:contents' : 'contents'}>{extrasPrincipais.map((extra) => renderExtra(extra))}</div>
            {extrasAvancados.length > 0 && <button type="button" onClick={() => setFiltrosAvancados((aberto) => !aberto)} aria-expanded={filtrosAvancados} className={`h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-institutional ${compacto ? 'hidden md:inline-flex' : 'inline-flex'}`}><SlidersHorizontal className="h-4 w-4" />Mais filtros{avancadosAtivos > 0 && <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-digital px-1 text-[10px] font-bold text-white">{avancadosAtivos}</span>}<ChevronDown className={`h-3.5 w-3.5 transition-transform ${filtrosAvancados ? 'rotate-180' : ''}`} /></button>}
          </div>

          <div className="portal-filter-actions order-2 ml-auto flex shrink-0 gap-2 md:order-3">
            {hasFilters && (
              <Button 
                variant="outline" 
                onClick={() => setShowClearConfirm(true)} 
                className="text-slate-600"
                disabled={isFiltering || isPending || isLoading}
              >
                {(isFiltering || isPending || isLoading) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <X className="h-4 w-4 sm:mr-1" />
                )}
                <span className="hidden sm:inline">Limpar</span>
              </Button>
            )}
            <div className="relative" ref={menuRef}>
              <Button
                variant="outline"
                onClick={() => setMenuExportacao((aberto) => !aberto)}
                className="gap-2 text-slate-600"
                aria-haspopup="menu"
                aria-expanded={menuExportacao}
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Baixar</span>
                <ChevronDown className="hidden h-4 w-4 sm:block" />
              </Button>
              {menuExportacao && (
                <div role="menu" className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                  <p className="px-3 py-1.5 text-xs text-slate-500">Com os filtros aplicados</p>
                  {FORMATOS_EXPORTACAO.map(({ formato, rotulo, icone: Icone }) => (
                    <button
                      key={formato}
                      role="menuitem"
                      onClick={() => handleExport(formato)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-text-secondary hover:bg-blue-50 hover:text-institutional"
                    >
                      <Icone className="h-4 w-4 text-digital" />
                      {rotulo}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        {extrasAvancados.length > 0 && filtrosAvancados && <div className={`mt-2.5 border-t border-slate-100 pt-2.5 ${compacto ? 'hidden md:block' : ''}`}><div className={page === 'servidores' ? 'flex flex-wrap gap-2' : 'grid grid-cols-2 gap-x-2.5 gap-y-2 sm:grid-cols-3 lg:grid-cols-4'}>{extrasAvancados.map((extra) => renderExtra(extra, page !== 'servidores'))}</div></div>}
        {compacto && tags.length > 0 && <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="Filtros aplicados">{tags.map((tag) => <span key={tag.id} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{tag.label}<button type="button" onClick={() => removerFiltro(tag.tipo, tag.param)} className="cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-white hover:text-red-600" aria-label={`Remover filtro ${tag.label}`}><X className="h-3 w-3" /></button></span>)}</div>}
      </div>

      <Dialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Limpar Filtros?</DialogTitle>
            <DialogDescription>
              Isso irá remover todos os filtros aplicados e voltar para a listagem padrão do ano atual.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowClearConfirm(false)}>
              Cancelar
            </Button>
            <Button onClick={clearFilters}>
              Confirmar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

interface DetailsModalProps {
  open: boolean
  onClose: () => void
  title: string
  description: string
  periodicidade: string
  totalRegistros: number
  ultimaAtualizacao: string
  columns: { campo: string; tipo: string; descricao: string; exemplo: string }[]
  page: string
}

export function DetailsModal({
  open,
  onClose,
  title,
  description,
  periodicidade,
  totalRegistros,
  ultimaAtualizacao,
  columns,
  page
}: DetailsModalProps) {
  const [activeTab, setActiveTab] = useState<"dicionario" | "downloads" | "api">("dicionario")
  const [isDownloading, setIsDownloading] = useState(false)

  const handleDownload = async (format: 'csv' | 'json') => {
    setIsDownloading(true)
    setTimeout(() => {
      const params = new URLSearchParams({ format })
      window.location.href = `/api/export?type=${page}&${params.toString()}`
      setIsDownloading(false)
    }, 1000)
  }

  const getApiEndpoint = () => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
    return `${baseUrl}/api/${page}`
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription className="text-sm mt-2">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between text-sm text-slate-600 py-3 border-y border-slate-200">
          <span><strong>Atualização:</strong> {periodicidade}</span>
          <span><strong>Registros:</strong> {totalRegistros.toLocaleString('pt-BR')}</span>
          <span><strong>Última:</strong> {ultimaAtualizacao}</span>
        </div>

        <div className="flex gap-1 mt-4 border-b border-slate-200">
          <button
            onClick={() => setActiveTab("dicionario")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === "dicionario" 
                ? "bg-digital text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Dicionário de Dados
          </button>
          <button
            onClick={() => setActiveTab("downloads")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === "downloads" 
                ? "bg-digital text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Downloads
          </button>
          <button
            onClick={() => setActiveTab("api")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === "api" 
                ? "bg-digital text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            API
          </button>
        </div>

        <div className="flex-1 overflow-y-auto mt-4">
          {activeTab === "dicionario" && (
            <div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium text-slate-600">Campo</th>
                    <th className="text-left px-3 py-2 font-medium text-slate-600">Tipo</th>
                    <th className="text-left px-3 py-2 font-medium text-slate-600">Descrição</th>
                    <th className="text-left px-3 py-2 font-medium text-slate-600">Exemplo</th>
                  </tr>
                </thead>
                <tbody>
                  {columns.map((col, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="px-3 py-2 font-mono text-xs text-digital">{col.campo}</td>
                      <td className="px-3 py-2 text-slate-600">{col.tipo}</td>
                      <td className="px-3 py-2 text-slate-700">{col.descricao}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-600">{col.exemplo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "downloads" && (
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => handleDownload('csv')}
                disabled={isDownloading}
                className="flex flex-col items-center justify-center p-6 border-2 border-slate-200 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-colors disabled:opacity-50"
              >
                {isDownloading ? (
                  <Loader2 className="mb-2 h-10 w-10 animate-spin text-digital" />
                ) : (
                  <FileSpreadsheet className="mb-2 h-10 w-10 text-digital" />
                )}
                <span className="font-medium text-slate-700">Download CSV</span>
                <span className="text-xs text-slate-600 mt-1">Planilha editável</span>
              </button>
              <button
                onClick={() => handleDownload('json')}
                disabled={isDownloading}
                className="flex flex-col items-center justify-center p-6 border-2 border-slate-200 rounded-xl hover:border-amber-500 hover:bg-amber-50 transition-colors disabled:opacity-50"
              >
                {isDownloading ? (
                  <Loader2 className="h-10 w-10 text-amber-800 animate-spin mb-2" />
                ) : (
                  <FileJson className="h-10 w-10 text-amber-800 mb-2" />
                )}
                <span className="font-medium text-slate-700">Download JSON</span>
                <span className="text-xs text-slate-600 mt-1">Formato estruturado</span>
              </button>
            </div>
          )}

          {activeTab === "api" && (
            <div className="space-y-4">
              <div className="bg-slate-900 rounded-lg p-4">
                <p className="text-slate-500 text-xs mb-2">Endpoint</p>
                <code className="text-emerald-400 text-sm font-mono">
                  GET {getApiEndpoint()}
                </code>
              </div>

              <div>
                <p className="text-slate-600 text-sm font-medium mb-2">Parâmetros Supported</p>
                <ul className="text-sm text-slate-600 space-y-1">
                  <li><code className="bg-slate-100 px-1 rounded">ano</code> - Filtrar por ano</li>
                  <li><code className="bg-slate-100 px-1 rounded">limit</code> - Limite de registros</li>
                  <li><code className="bg-slate-100 px-1 rounded">offset</code> - Offset de paginação</li>
                </ul>
              </div>

              <div>
                <p className="text-slate-600 text-sm font-medium mb-2">Exemplo de Resposta</p>
                <pre className="bg-slate-900 text-slate-300 p-4 rounded-lg text-xs overflow-x-auto">
{`{
  "data": [
    {
      "id": "abc123",
      "campo1": "valor1",
      "campo2": "valor2"
    }
  ],
  "meta": {
    "total": 100,
    "limit": 10,
    "offset": 0
  }
}`}
                </pre>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
