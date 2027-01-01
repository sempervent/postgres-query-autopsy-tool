import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'

export type ClickableRowSelectedEmphasis = 'fill' | 'accent-bar'

export type ClickableRowProps = {
  onActivate: () => void
  children: ReactNode
  selected?: boolean
  /** How selection is shown when `selected` is true. `fill` tints the row; `accent-bar` keeps your background and adds a left accent bar (e.g. tinted callout cards). */
  selectedEmphasis?: ClickableRowSelectedEmphasis
  /** Fired on mouse enter and focus — for lightweight prefetch (e.g. lazy pair detail) without blocking activate. */
  onPointerIntent?: () => void
  style?: CSSProperties
  className?: string
  'aria-label'?: string
  'data-finding-id'?: string
  /** Phase 142: Ranked row opened from graph issue band (continuity cue for tests / SR context). */
  'data-pqat-graph-pivot-from-issue-band'?: string
  /** Phase 144: strongest vs alternate local citation opened from graph band (cluster). */
  'data-pqat-graph-pivot-tier'?: string
}

/**
 * Row-level navigation target with inner action buttons (e.g. Copy).
 * Uses role="button" + keyboard activation so inner controls can be real buttons.
 */
export function ClickableRow({
  onActivate,
  children,
  selected,
  selectedEmphasis = 'fill',
  onPointerIntent,
  style,
  className,
  'aria-label': ariaLabel,
  'data-finding-id': dataFindingId,
  'data-pqat-graph-pivot-from-issue-band': dataGraphPivotFromIssueBand,
  'data-pqat-graph-pivot-tier': dataGraphPivotTier,
}: ClickableRowProps) {
  const selectedStyle: CSSProperties | undefined =
    selected === true
      ? selectedEmphasis === 'accent-bar'
        ? {
            border: '1px solid var(--accent-border)',
            boxShadow: 'inset 3px 0 0 0 var(--accent-border)',
          }
        : {
            border: '1px solid var(--accent-border)',
            background: 'color-mix(in srgb, var(--accent-bg) 28%, transparent)',
          }
      : undefined

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-pressed={selected}
      data-finding-id={dataFindingId}
      data-pqat-graph-pivot-from-issue-band={dataGraphPivotFromIssueBand}
      data-pqat-graph-pivot-tier={dataGraphPivotTier}
      className={['clickableRow', selected ? 'clickableRow--selected' : '', className].filter(Boolean).join(' ')}
      onMouseEnter={() => onPointerIntent?.()}
      onFocus={() => onPointerIntent?.()}
      onClick={(e) => {
        // Do not treat clicks on nested interactive controls as row selection (defense in depth).
        const t = e.target as HTMLElement | null
        if (t?.closest('button, a[href], input, textarea, select, [data-pqat-row-no-activate]')) return
        onActivate()
      }}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onActivate()
        }
      }}
      style={{
        cursor: 'pointer',
        textAlign: 'left',
        outline: 'none',
        ...style,
        ...selectedStyle,
      }}
    >
      {children}
    </div>
  )
}
