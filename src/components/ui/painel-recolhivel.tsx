"use client"

import { useId, useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"

interface PainelRecolhivelProps {
  titulo: string
  icone?: ReactNode
  /** Texto auxiliar exibido no cabeçalho só quando o painel está aberto. */
  subtitulo?: ReactNode
  /** Resumo discreto à direita do título, visível mesmo recolhido (ex.: total). */
  resumo?: ReactNode
  inicialAberto?: boolean
  className?: string
  /** Classes do corpo, abaixo do cabeçalho. */
  corpoClassName?: string
  children: ReactNode
}

/**
 * Seção em accordion: cabeçalho compacto e clicável, seta que gira e conteúdo que expande com
 * animação de altura (grid-template-rows 0fr → 1fr). Recolhido, o conteúdo fica `inert`,
 * fora da ordem de tabulação e dos leitores de tela.
 */
export function PainelRecolhivel({ titulo, icone, subtitulo, resumo, inicialAberto = false, className = "", corpoClassName = "p-2.5 sm:p-3", children }: PainelRecolhivelProps) {
  const [aberto, setAberto] = useState(inicialAberto)
  const idConteudo = useId()
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border border-border-subtle bg-white shadow-[0_1px_4px_rgba(18,52,91,0.04)] ${className}`} aria-label={titulo} data-aberto={aberto || undefined}>
      <h2>
        <button
          type="button"
          onClick={() => setAberto((atual) => !atual)}
          aria-expanded={aberto}
          aria-controls={idConteudo}
          className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-digital/40"
        >
          {icone && <span className="flex shrink-0 text-slate-400 [&_svg]:h-4 [&_svg]:w-4" aria-hidden="true">{icone}</span>}
          <span className="min-w-0 truncate text-[13px] font-bold text-institutional">{titulo}</span>
          {subtitulo && <span className={`hidden min-w-0 truncate text-[11px] text-text-secondary transition-opacity duration-300 sm:inline ${aberto ? "opacity-100" : "opacity-0"}`}>{subtitulo}</span>}
          <span className="ml-auto flex shrink-0 items-center gap-2">
            {resumo && <span className="text-[11px] font-semibold tabular-nums text-slate-500">{resumo}</span>}
            <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-300 motion-reduce:transition-none ${aberto ? "rotate-180 text-digital" : ""}`} aria-hidden="true" />
          </span>
        </button>
      </h2>
      <div
        id={idConteudo}
        inert={!aberto}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${aberto ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className={`border-t border-slate-100 ${corpoClassName}`}>{children}</div>
        </div>
      </div>
    </section>
  )
}
