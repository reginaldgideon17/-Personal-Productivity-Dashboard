import formatSize from '../lib/formatSize.js'

export default function StorageMeter({ usage, title, loading = false, error = '' }) {
  const used = Math.max(0, Number(usage?.used) || 0)
  const limit = Math.max(0, Number(usage?.limit) || 0)
  const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 0
  const accessiblePercent = Number(percent.toFixed(2))
  const description = error
    ? `Storage unavailable: ${error}`
    : loading
      ? 'Loading storage usage…'
      : `${formatSize(used)} of ${formatSize(limit)} used`

  return (
    <div className={`storage-meter${title ? ' storage-meter-sidebar' : ''}`}>
      {title && <strong>{title}</strong>}
      <div
        aria-label="File storage used"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={accessiblePercent}
        aria-valuetext={description}
        className="storage-bar"
        role="progressbar"
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <small role={error ? 'alert' : undefined}>{description}</small>
    </div>
  )
}
