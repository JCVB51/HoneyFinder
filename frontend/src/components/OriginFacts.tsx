import { sellerProvidedField } from '../lib/displayText'

type OriginFactsProps = {
  disclaimer?: string | null
  floralSource?: string | null
  harvestNotes?: string | null
  originNotes?: string | null
  batchCode?: string | null
  compact?: boolean
}

export default function OriginFacts({
  disclaimer,
  floralSource,
  harvestNotes,
  originNotes,
  batchCode,
  compact = false,
}: OriginFactsProps) {
  const rows = [
    { label: 'Floral source', value: sellerProvidedField(floralSource) },
    { label: 'Harvest notes', value: sellerProvidedField(harvestNotes) },
    { label: 'Origin notes', value: sellerProvidedField(originNotes) },
    { label: 'Batch', value: sellerProvidedField(batchCode) },
  ].filter((row) => row.value)

  return (
    <div className={`origin-callout${compact ? ' origin-callout-compact' : ''}`}>
      <h3>Seller-provided origin</h3>
      <p>
        {disclaimer?.trim() ||
          'Origin, floral source, harvest, and batch details are seller-provided claims. HoneyFinder does not independently verify them.'}
      </p>
      {rows.length > 0 ? (
        <dl className="origin-facts">
          {rows.map((row) => (
            <div key={row.label} className="origin-fact">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-dim" style={{ marginTop: '0.65rem' }}>
          No origin details were provided for this product yet.
        </p>
      )}
    </div>
  )
}
