import { useState } from 'react'

function formatName(name) {
  const raw = (name || '').trim()
  if (!raw || raw.toLowerCase() === 'unknown') return 'Unknown'
  const parts = raw.split(',').map(s => s.trim()).filter(s => s && s !== '-' && !/^[-–—]+$/.test(s))
  if (parts.length >= 3) return parts[0] + ', ' + parts[2] + ', ' + parts[1]
  if (parts.length === 2) return parts[0] + ', ' + parts[1]
  if (parts.length === 1) return parts[0]
  return 'Unknown'
}

export default function Providers({ providers = [], clinics = [], tests = [], onSelect, onSelectClinic, selectedReps = [], reps = [], role, clinicReps = [] }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('tests')

  let filtered = providers
  if (selectedReps.length > 0) {
    const clinicIds = clinics.filter(c => selectedReps.includes(c.rep_id) || clinicReps.some(cr => cr.clinic_id === c.id && selectedReps.includes(cr.rep_id))).map(c => c.id)
    filtered = filtered.filter(p => clinicIds.includes(p.clinic_id))
  }
  if (search) {
    filtered = filtered.filter(p => (p.name || '').toLowerCase().includes(search.toLowerCase()))
  }

  filtered.sort((a, b) => {
    if (sort === 'name') return (a.name || '').localeCompare(b.name || '')
    if (sort === 'rep' && role !== 'rep') {
      const ca = clinics.find(c => c.id === a.clinic_id)
      const cb = clinics.find(c => c.id === b.clinic_id)
      const ra = reps.find(r => r.id === ca?.rep_id)?.full_name || 'zzz'
      const rb = reps.find(r => r.id === cb?.rep_id)?.full_name || 'zzz'
      return ra.localeCompare(rb)
    }
    if (sort === 'tests') {
      const aCount = tests.filter(t => t.provider_id === a.id).length
      const bCount = tests.filter(t => t.provider_id === b.id).length
      return bCount - aCount
    }
    return 0
  })

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center' }}>
        <span style={{ color: '#9ca3af', fontSize: 13 }}>{filtered.length} providers</span>
        <input
          placeholder="Search providers..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, maxWidth: 300 }}
        />
        <select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="name">Sort by Name</option>
          <option value="tests">Sort by Tests</option>
          {role !== 'rep' && <option value="rep">Sort by Rep</option>}
        </select>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Provider</th>
              <th>Clinic</th>
              {role !== 'rep' && <th>Rep</th>}
              <th>NPI</th>
              <th>Tests</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => {
              const clinic = clinics.find(c => c.id === p.clinic_id)
              let name = formatName(p.name)
              const needsInfo = !p.npi
              if (name === 'Unknown') {
                const sample = tests.find(t => t.provider_id === p.id && t.provider_name)
                if (sample) name = sample.provider_name
              }
              return (
                <tr key={p.id} style={{ cursor: 'pointer' }}>
                  <td style={{ color: needsInfo ? '#f59e0b' : '#14b8a6' }} onClick={() => onSelect && onSelect(p)}>{name}{needsInfo && ' (click to edit)'}</td>
                  <td 
                    style={{ color: '#14b8a6', cursor: 'pointer' }} 
                    onClick={(e) => { e.stopPropagation(); if (onSelectClinic && clinic) onSelectClinic(clinic) }}
                  >
                    {clinic?.name || p.clinics?.name || '—'}
                  </td>
                  {role !== 'rep' && <td onClick={() => onSelect && onSelect(p)}>{reps.find(r => r.id === clinic?.rep_id)?.full_name || '—'}</td>}
                  <td onClick={() => onSelect && onSelect(p)}>{p.npi || '—'}</td>
                  <td onClick={() => onSelect && onSelect(p)}>{tests.filter(t => t.provider_id === p.id).length}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!filtered.length && <p style={{ color: '#6b7280', padding: 16 }}>No providers found.</p>}
      </div>
    </div>
  )
}
