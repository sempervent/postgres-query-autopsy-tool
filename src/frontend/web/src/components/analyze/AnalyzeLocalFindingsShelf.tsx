import { useId } from 'react'
import type { AnalysisFinding } from '../../api/types'
import {
  ariaLabelFullWriteUpInRankedList,
  evidenceNavCopy,
  severityChipClass,
  severityLabel,
} from '../../presentation/localEvidencePresentation'

function truncateText(s: string, max: number) {
  const t = s.trim()
  if (t.length <= max) return t
  return `${t.slice(0, Math.max(0, max - 1))}…`
}

const PREVIEW_COUNT = 2

export function AnalyzeLocalFindingsShelf(props: {
  findings: AnalysisFinding[]
  onSeeInRankedList: (findingId: string) => void
  /** Workspace strip under the graph vs selected-node column (full shelf when workspace hidden). */
  variant: 'workspace' | 'detail'
  testId?: string
  /**
   * Phase 137: under-graph previews stay optional after the issue summary — shorter copy, no “strongest” badge,
   * demoted Ranked CTAs, and (single-finding) no repeated summary paragraph.
   */
  compactWorkspacePreview?: boolean
  /** Phase 139: default-closed disclosure so the graph issue band is not competing with preview rows. */
  foldPreviewsInDetails?: boolean
  /** Phase 141: top finding’s Ranked jump lives on the issue band — hide duplicate CTA on first preview row. */
  hideTopFindingRankedButton?: boolean
  /** Phase 142: active graph investigation — omit preview summary paragraphs (titles + actions only). */
  omitPreviewSummaries?: boolean
  /** Phase 144: graph band owns Ranked jumps — hide per-row / other-title Ranked buttons; titles stay for context. */
  suppressWorkspaceRankedRowButtons?: boolean
  /** Phase 146: finding id for the active local thread (from `resolveActiveLocalThread`). */
  activeLocalFindingId?: string | null
  /** Phase 146: chosen graph-band pick is not the strongest-ranked local citation. */
  chosenThreadOverridesStrongest?: boolean
}) {
  const {
    findings,
    onSeeInRankedList,
    variant,
    testId = 'analyze-local-findings-shelf',
    compactWorkspacePreview = false,
    foldPreviewsInDetails = false,
    hideTopFindingRankedButton = false,
    omitPreviewSummaries = false,
    suppressWorkspaceRankedRowButtons = false,
    activeLocalFindingId = null,
    chosenThreadOverridesStrongest = false,
  } = props
  const headingId = useId()
  const liveId = useId()

  const top = findings.slice(0, PREVIEW_COUNT)
  const rest = findings.slice(PREVIEW_COUNT)
  const compact = compactWorkspacePreview && variant === 'workspace'
  const fold = Boolean(foldPreviewsInDetails && compact && findings.length > 0)
  const omitLeadSummary = compact && findings.length === 1
  const hidePreviewSummary = Boolean(compact && omitPreviewSummaries)
  const suppressRankedButtons = Boolean(suppressWorkspaceRankedRowButtons && variant === 'workspace' && compact)
  const shellClass =
    variant === 'workspace'
      ? `pqat-graphLocalFindingsShelf pqat-graphLocalFindingsShelf--workspace${fold ? ' pqat-graphLocalFindingsShelf--folded' : ''}`
      : 'pqat-graphLocalFindingsShelf pqat-graphLocalFindingsShelf--detail'

  if (!findings.length) {
    return (
      <div className={shellClass} data-testid={testId}>
        <p className="pqat-hint pqat-hint--tight pqat-graphLocalFindingsShelf--empty" data-testid={`${testId}-empty`} style={{ margin: 0 }}>
          No ranked findings cite this operator.
        </p>
      </div>
    )
  }

  const listBlock = (
    <>
      <h3 className="pqat-graphLocalFindingsShelf__title" id={headingId}>
        {compact
          ? hideTopFindingRankedButton
            ? suppressRankedButtons
              ? 'Citation titles'
              : 'Other ranked citations'
            : 'More in Ranked'
          : 'Why this operator matters'}
      </h3>
      <ol className="pqat-graphLocalFindingsShelf__list" aria-label="Preview of ranked findings for this operator">
        {top.map((f, i) => {
          const activeThreadRow = Boolean(
            chosenThreadOverridesStrongest && activeLocalFindingId && f.findingId === activeLocalFindingId,
          )
          return (
          <li
            key={f.findingId}
            className={`pqat-localFindingPreview${i === 0 ? ' pqat-localFindingPreview--lead' : ' pqat-localFindingPreview--secondary'}${activeThreadRow ? ' pqat-localFindingPreview--activeThread' : ''}`}
            data-pqat-preview-finding-id={f.findingId}
            data-pqat-local-preview-active-thread={activeThreadRow ? '1' : undefined}
          >
            {i === 0 && !compact ? <div className="pqat-localFindingPreview__badge">Strongest match</div> : null}
            <div className="pqat-localFindingPreview__head">
              <span className={severityChipClass(f.severity)}>{severityLabel(f.severity)}</span>
              <span className="pqat-localFindingPreview__title">
                {truncateText(f.title, compact ? (i === 0 ? 72 : 56) : i === 0 ? 80 : 64)}
              </span>
            </div>
            {!hidePreviewSummary && !(omitLeadSummary && i === 0) ? (
              <p className="pqat-localFindingPreview__summary">
                {truncateText(f.summary, compact ? (i === 0 ? 100 : 80) : i === 0 ? 180 : 120)}
              </p>
            ) : null}
            {!(hideTopFindingRankedButton && i === 0) && !suppressRankedButtons ? (
              <button
                type="button"
                className="pqat-btn pqat-btn--ghost pqat-btn--sm"
                data-testid={`${testId}-see-${f.findingId}`}
                aria-label={ariaLabelFullWriteUpInRankedList(f.title)}
                onClick={() => onSeeInRankedList(f.findingId)}
              >
                {compact
                  ? hideTopFindingRankedButton && i > 0
                    ? evidenceNavCopy.jumpToRankedRow
                    : evidenceNavCopy.fullWriteUpInRanked
                  : evidenceNavCopy.openInRankedList}
              </button>
            ) : null}
          </li>
          )
        })}
      </ol>
      {findings.length > PREVIEW_COUNT ? (
        <p className="pqat-graphLocalFindingsShelf__truncationCue" data-testid="analyze-local-evidence-truncation-cue">
          {compact ? (
            <>
              {suppressRankedButtons ? (
                chosenThreadOverridesStrongest ? (
                  <>
                    {PREVIEW_COUNT}/{findings.length} shown · graph band follows your pick.
                  </>
                ) : (
                <>{PREVIEW_COUNT}/{findings.length} shown · open Ranked from graph band.</>
                )
              ) : (
                <>
                  Showing {PREVIEW_COUNT} of {findings.length} · +{rest.length} more titles in Ranked.
                </>
              )}
            </>
          ) : (
            <>
              <strong>Previews</strong> {PREVIEW_COUNT} of {findings.length} · +{rest.length} under <strong>Other titles</strong>
              <span className="pqat-graphLocalFindingsShelf__truncationCueHint"> · Full rows stay in Ranked.</span>
            </>
          )}
        </p>
      ) : null}
      {rest.length > 0 ? (
        <details className="pqat-graphLocalFindingsShelf__more">
          <summary data-testid="analyze-local-evidence-other-titles-summary">Other titles ({rest.length})</summary>
          <ul className="pqat-graphLocalFindingsShelf__moreList">
            {rest.map((f) => (
              <li key={f.findingId}>
                {suppressRankedButtons ? (
                  <span className="pqat-graphLocalFindingsShelf__titleOnly" data-testid={`${testId}-title-${f.findingId}`}>
                    {truncateText(f.title, 64)}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="pqat-graphLocalFindingsShelf__moreLink"
                    data-testid={`${testId}-see-${f.findingId}`}
                    aria-label={ariaLabelFullWriteUpInRankedList(f.title)}
                    onClick={() => onSeeInRankedList(f.findingId)}
                  >
                    {truncateText(f.title, 64)}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  )

  return (
    <section className={shellClass} data-testid={testId} role="region" aria-labelledby={headingId}>
      <span id={liveId} className="pqat-srOnly" aria-live="polite" aria-atomic="true">
        {findings.length} related finding{findings.length === 1 ? '' : 's'} for this operator.
      </span>
      {fold ? (
        <details className="pqat-details pqat-details--muted pqat-graphLocalFindingsShelf__fold">
          <summary
            className="pqat-graphLocalFindingsShelf__foldSummary"
            data-testid="analyze-graph-local-shelf-fold-summary"
            aria-label={
              hideTopFindingRankedButton
                ? `Other citations: ${findings.length}`
                : `More in Ranked: ${findings.length} citation${findings.length === 1 ? '' : 's'}`
            }
          >
            {hideTopFindingRankedButton ? 'Other citations' : 'More in Ranked'} · {findings.length} citation
            {findings.length === 1 ? '' : 's'}
          </summary>
          <div className="pqat-graphLocalFindingsShelf__foldBody">{listBlock}</div>
        </details>
      ) : (
        listBlock
      )}
    </section>
  )
}
