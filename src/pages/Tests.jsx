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

  return (
    <div>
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
