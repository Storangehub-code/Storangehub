import { useState } from 'react'

function formatDate(d) {
  if (!d) return ''
  const [y, m, day] = d.split('T')[0].split('-')
  return `${m}-${day}-${y}`
}

function formatName(name) {
  if (!name) return '—'
  const parts = name.split(',').map(s => s.trim())
  if (parts.length >= 3) return `${parts[0]}, ${parts[2]}, ${parts[1]}`
  if (parts.length === 2) return `${parts[0]}, ${parts[1]}`
  return name
}

export default function Tests({ tests = [], clinics = [], providers = [], onSelectClinic, onSelectProvider, selectedReps = [], clinicReps = [] }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [sortKey, setSortKey] = useState('collected')
  const [sortDir, setSortDir] = useState('desc')
  const [dateRange, setDateRange] = useState({ start: null, end: null })
  const perPage = 25

  let filtered = tests
  if (selectedReps.length > 0) {
    const clinicIds = clinics.filter(c => selectedReps.includes(c.rep_id) || clinicReps.some(cr => cr.clinic_id === c.id && selectedReps.includes(cr.rep_id))).map(c => c.id)
    filtered = filtered.filter(t => clinicIds.includes(t.clinic_id))
  }
  if (search) {
    filtered = filtered.filter(t => 
      (t.test_type || '').toLowerCase().includes(search.toLowerCase()) ||
      (t.accession || '').toLowerCase().includes(search.toLowerCase())
    )
  }

  const dates = filtered.map(t => t.received_at || t.received || t.released || t.finalized_at || t.finalized).filter(Boolean).sort()
  const earliestDate = '2026-01-01'
  const latestDate = dates[dates.length - 1]?.split('T')[0] || new Date().toISOString().split('T')[0]
  const startDate = (dateRange.start || earliestDate).split('T')[0]
  const endDate = (dateRange.end || latestDate).split('T')[0]

  filtered = filtered.filter(t => {
    const d = (t.received_at || t.received || t.released || t.finalized_at || t.finalized || '').split('T')[0]
    if (!d) return false
    return d >= startDate && d <= endDate
  })

  const getVal = (t, key) => {
    if (key === 'accession') return t.accession || ''
    if (key === 'collected') return t.collected_at || t.collected || ''
    if (key === 'received') return t.received_at || t.received || ''
    if (key === 'released') return t.released || t.finalized_at || t.finalized || ''
    if (key === 'test') return t.test_type || ''
    if (key === 'clinic') return clinics.find(c => c.id === t.clinic_id)?.name || ''
    if (key === 'provider') {
      const prov = providers.find(p => p.id === t.provider_id)
      if (prov?.name) return formatName(prov.name)
      if (prov) return `${prov.last_name || ''}, ${prov.first_name || ''}`.replace(/^, |, $/g, '').trim()
      return t.provider_name || ''
    }
    return ''
  }

  const sorted = [...filtered].sort((a, b) => {
    const va = getVal(a, sortKey)
    const vb = getVal(b, sortKey)
    const cmp = va.localeCompare(vb)
    return sortDir === 'asc' ? cmp : -cmp
  })
  const paged = sorted.slice(page * perPage, (page + 1) * perPage)
  const totalPages = Math.ceil(filtered.length / perPage)

  function toggleSort(key) {
    if (sortKey === key) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
    setPage(0)
  }

  function exportExcel() {
    const headers = ['Accession', 'Collected', 'Received', 'Released', 'Test', 'Clinic', 'Provider']
    const rows = sorted.map(t => [
      t.accession || '',
      formatDate(t.collected_at || t.collected),
      formatDate(t.received_at || t.received),
      formatDate(t.released || t.finalized_at || t.finalized),
      t.test_type || '',
      clinics.find(c => c.id === t.clinic_id)?.name || '',
      getVal(t, 'provider')
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'tests.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const cols = [
    { key: 'accession', label: 'Accession' },
    { key: 'collected', label: 'Collected' },
    { key: 'received', label: 'Received' },
    { key: 'released', label: 'Released' },
    { key: 'test', label: 'Test' },
    { key: 'clinic', label: 'Clinic' },
    { key: 'provider', label: 'Provider' }
  ]

  const range = new Date(latestDate) - new Date(earliestDate) || 1

  return (
    <div>
      <div style={{ marginBottom: 16, width: '50%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#9ca3af', marginBottom: 8, alignItems: 'center' }}>
          
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button onClick={() => {
          const now = new Date()
          const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
          const end = now.toISOString().split('T')[0]
          setDateRange({ start, end })
        }} style={{ background: '#14b8a6', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 14 }}>This Month</button>
        <button onClick={() => {
          const now = new Date()
          const q = Math.floor(now.getMonth() / 3)
          const start = new Date(now.getFullYear(), q * 3, 1).toISOString().split('T')[0]
          const end = now.toISOString().split('T')[0]
          setDateRange({ start, end })
        }} style={{ background: '#0ea5e9', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 14 }}>This Quarter</button>
        <button onClick={() => setDateRange({ start: null, end: null })} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 14 }}>Reset</button>
      </div>

          <input type="date" value={startDate} min={earliestDate} max={endDate} onChange={e => { setDateRange({ ...dateRange, start: e.target.value }); setPage(0) }} style={{ background: '#1f2937', color: '#fff', border: '1px solid #374151', borderRadius: 4, padding: '4px 8px' }} />
          <input type="date" value={endDate} min={startDate} max={latestDate} onChange={e => { setDateRange({ ...dateRange, end: e.target.value }); setPage(0) }} style={{ background: '#1f2937', color: '#fff', border: '1px solid #374151', borderRadius: 4, padding: '4px 8px' }} />
        </div>
        <div style={{ position: 'relative', height: 20 }}>
          <div style={{ position: 'absolute', top: 8, left: 0, right: 0, height: 4, background: '#374151', borderRadius: 2 }}></div>
          <div style={{ position: 'absolute', top: 8, left: `${((new Date(startDate) - new Date(earliestDate)) / range) * 100}%`, width: `${Math.max(0, ((new Date(endDate) - new Date(startDate)) / range) * 100)}%`, height: 4, background: '#14b8a6', borderRadius: 2 }}></div>
          <div onMouseDown={(e) => { const track = e.currentTarget.parentElement; const rect = track.getBoundingClientRect(); const move = (ev) => { const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)); const d = new Date(new Date(earliestDate).getTime() + x * range).toISOString().split('T')[0]; if (d <= endDate) setDateRange({ ...dateRange, start: d }); }; move(e); const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); }; document.addEventListener('mousemove', move); document.addEventListener('mouseup', up); }} style={{ position: 'absolute', top: 0, left: `${((new Date(startDate) - new Date(earliestDate)) / range) * 100}%`, width: 16, height: 16, background: '#fff', border: '2px solid #14b8a6', borderRadius: '50%', cursor: 'pointer', transform: 'translateX(-50%)', zIndex: 2 }}></div>
          <div onMouseDown={(e) => { const track = e.currentTarget.parentElement; const rect = track.getBoundingClientRect(); const move = (ev) => { const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)); const d = new Date(new Date(earliestDate).getTime() + x * range).toISOString().split('T')[0]; if (d >= startDate) setDateRange({ ...dateRange, end: d }); }; move(e); const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); }; document.addEventListener('mousemove', move); document.addEventListener('mouseup', up); }} style={{ position: 'absolute', top: 0, left: `${((new Date(endDate) - new Date(earliestDate)) / range) * 100}%`, width: 16, height: 16, background: '#fff', border: '2px solid #14b8a6', borderRadius: '50%', cursor: 'pointer', transform: 'translateX(-50%)', zIndex: 2 }}></div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center' }}>
        <input
          placeholder="Search tests..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(0) }}
          style={{ flex: 1, maxWidth: 300 }}
        />
        <span style={{ color: '#9ca3af', fontSize: 14 }}>{filtered.length} tests</span>
        <button className="btn" onClick={exportExcel}>Export Excel</button>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              {cols.map(c => (
                <th key={c.key} onClick={() => toggleSort(c.key)} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  {c.label} {sortKey === c.key && (sortDir === 'asc' ? '↑' : '↓')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.map(t => (
              <tr key={t.id}>
                <td>{t.accession || '—'}</td>
                <td>{formatDate(t.collected_at || t.collected) || '—'}</td>
                <td>{formatDate(t.received_at || t.received) || '—'}</td>
                <td>{formatDate(t.released || t.finalized_at || t.finalized) || '—'}</td>
                <td>{t.test_type || '—'}</td>
                <td style={{ color: '#14b8a6', cursor: 'pointer' }} onClick={() => onSelectClinic && clinics.find(c => c.id === t.clinic_id) && onSelectClinic(clinics.find(c => c.id === t.clinic_id))}>
                  {clinics.find(c => c.id === t.clinic_id)?.name || '—'}
                </td>
                <td style={{ color: '#14b8a6', cursor: 'pointer' }} onClick={() => onSelectProvider && providers.find(p => p.id === t.provider_id) && onSelectProvider(providers.find(p => p.id === t.provider_id))}>
                  {getVal(t, 'provider') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!paged.length && <p style={{ color: '#6b7280', padding: 16 }}>No tests found.</p>}
      </div>
      {totalPages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
          <button className="btn secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>← Prev</button>
          <span style={{ padding: '8px 12px', color: '#9ca3af' }}>{page + 1} / {totalPages}</span>
          <button className="btn secondary" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </div>
  )
}
