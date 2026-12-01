import { useState } from 'react'

function formatName(name) {
  const raw = (name || '').trim()
  if (!raw) return 'Unknown'
  const parts = raw.split(',').map(s => s.trim()).filter(Boolean)
  if (parts.length >= 3) return parts[0] + ', ' + parts[2] + ', ' + parts[1]
  if (parts.length === 2) return parts[0] + ', ' + parts[1]
  return parts[0] || raw
}

export default function MonthlyReport({ rep, clinics = [], tests = [], providers = [], onBack, clinicReps = [] }) {
  const now = new Date()
  const monthName = now.toLocaleString('default', { month: 'long', year: 'numeric' })
  const repClinics = clinics.filter(c => c.rep_id === rep.id || clinicReps.some(cr => cr.clinic_id === c.id && cr.rep_id === rep.id))
  const repClinicIds = new Set(repClinics.map(c => c.id))
  const repTests = tests.filter(t => repClinicIds.has(t.clinic_id))
  const repProviders = providers.filter(p => repClinicIds.has(p.clinic_id))

  const getDate = t => t.received_at || t.received || t.collected_at || t.collected || ''
  const dated = repTests.filter(t => getDate(t)).map(t => ({ ...t, d: new Date(getDate(t).split('T')[0]) }))

  const months = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1)
    const count = dated.filter(t => t.d >= d && t.d < next).length
    months.push({ label: d.toLocaleString('default', { month: 'short' }), count, full: d.toLocaleString('default', { month: 'long' }) })
  }

  const weeks = []
  for (let i = 7; i >= 0; i--) {
    const start = new Date(now)
    start.setDate(now.getDate() - now.getDay() - i * 7)
    start.setHours(0,0,0,0)
    const end = new Date(start)
    end.setDate(start.getDate() + 7)
    const count = dated.filter(t => t.d >= start && t.d < end).length
    const label = i === 0 ? 'This wk' : i === 1 ? 'Last wk' : `${i} wk`
    weeks.push({ label, count })
  }

  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const soFar = dated.filter(t => t.d >= thisMonthStart).length
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const dayOfMonth = now.getDate()
  const predicted = dayOfMonth > 0 ? Math.round(soFar / dayOfMonth * daysInMonth) : soFar

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  const activeAccounts = repClinics.filter(c => tests.some(t => t.clinic_id === c.id && (t.received_at || t.received || t.collected_at || t.collected || '') >= thirtyDaysAgo))
  const inactiveAccounts = repClinics.filter(c => !activeAccounts.includes(c))
  const activeProviders = repProviders.filter(p => tests.some(t => t.provider_id === p.id && (t.received_at || t.received || t.collected_at || t.collected || '') >= thirtyDaysAgo))
  const inactiveProviders = repProviders.filter(p => !activeProviders.includes(p))

  const maxM = Math.max(...months.map(m => m.count), 1)
  const maxW = Math.max(...weeks.map(w => w.count), 1)

  // Management takeaways
  const thisMonth = months[months.length - 1]
  const lastMonth = months[months.length - 2]
  const peak = months.reduce((a, b) => a.count > b.count ? a : b)
  const takeaways = []
  if (thisMonth && lastMonth) {
    if (thisMonth.count === lastMonth.count) {
      takeaways.push(`${thisMonth.full} matched ${lastMonth.full} at ${thisMonth.count} samples; both trail ${peak.full}’s peak of ${peak.count}.`)
    } else if (thisMonth.count > lastMonth.count) {
      takeaways.push(`${thisMonth.full} is up ${thisMonth.count - lastMonth.count} samples vs ${lastMonth.full} (${lastMonth.count}).`)
    } else {
      takeaways.push(`${thisMonth.full} is down ${lastMonth.count - thisMonth.count} samples vs ${lastMonth.full} (${lastMonth.count}).`)
    }
  }
  if (peak.count > 0 && thisMonth.count < peak.count) {
    const pct = ((1 - thisMonth.count / peak.count) * 100).toFixed(1)
    takeaways.push(`Volume is ${pct}% below the ${peak.full} peak. Last completed week: ${weeks[weeks.length - 2]?.count || 0} samples.`)
  }
  const actPct = repClinics.length ? ((activeAccounts.length / repClinics.length) * 100).toFixed(1) : 0
  if (actPct < 50) {
    takeaways.push(`Account activation is ${actPct}% (${activeAccounts.length} of ${repClinics.length}). Provider re-engagement is a growth priority.`)
  } else {
    takeaways.push(`${activeAccounts.length} of ${repClinics.length} accounts are active (${actPct}%).`)
  }
  if (weeks[weeks.length - 1]?.count === 0) {
    takeaways.push('Current-week zero is not directly comparable with completed weeks.')
  }

  function download() {
    window.print()
  }

  const totalSamples = months.reduce((s, m) => s + m.count, 0)

  return (
    <div>
      <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <button className="btn secondary" onClick={onBack}>← Back</button>
        <button className="btn" onClick={download}>Download PDF</button>
      </div>

      <div id="report" style={{ background: '#fff', color: '#111', maxWidth: 800, margin: '0 auto' }}>
        {/* Page 1 */}
        <div className="report-page" style={{ padding: 32, minHeight: 1000 }}>
          <div style={{ background: '#0f172a', color: '#fff', padding: '20px 24px', margin: '-32px -32px 24px -32px' }}>
            <div style={{ color: '#14b8a6', fontSize: 13, fontWeight: 600, letterSpacing: 1 }}>RESPONSE DX</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{rep.full_name} | Performance</div>
            <div style={{ fontSize: 14, color: '#94a3b8', marginTop: 4 }}>Territory performance overview • {monthName}</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
            <div style={{ background: '#f1f5f9', borderRadius: 8, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 0.5 }}>TOTAL TESTS</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{repTests.length.toLocaleString()}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Dashboard total</div>
            </div>
            <div style={{ background: '#f1f5f9', borderRadius: 8, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 0.5 }}>ACCOUNTS</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{repClinics.length}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>{activeAccounts.length} active / {inactiveAccounts.length} inactive</div>
            </div>
            <div style={{ background: '#f1f5f9', borderRadius: 8, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 0.5 }}>PROVIDERS</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{repProviders.length}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>{activeProviders.length} active / {inactiveProviders.length} inactive</div>
            </div>
            <div style={{ background: '#f1f5f9', borderRadius: 8, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 0.5 }}>{thisMonth.full.toUpperCase()}</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{soFar}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Samples / forecast: {predicted}</div>
            </div>
          </div>

          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Monthly sample volume</div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>{months[0].full}–{months[months.length-1].full} {now.getFullYear()} | {totalSamples} samples across six displayed months</div>
            <svg viewBox="0 0 600 140" style={{ width: '100%', height: 140 }}>
              {months.map((m, i) => {
                const x = 40 + i * 90
                const h = (m.count / maxM) * 100
                const y = 120 - h
                return (
                  <g key={i}>
                    <rect x={x} y={y} width="50" height={h} fill={i === months.length - 1 ? '#1e40af' : '#0d9488'} rx="3" />
                    <text x={x+25} y={y - 6} textAnchor="middle" fill="#111" fontSize="12" fontWeight="600">{m.count}</text>
                    <text x={x+25} y="135" textAnchor="middle" fill="#64748b" fontSize="11">{m.label}</text>
                  </g>
                )
              })}
            </svg>
          </div>

          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Weekly sample volume</div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>Last eight weeks | Current week is in progress</div>
            <svg viewBox="0 0 600 120" style={{ width: '100%', height: 120 }}>
              {weeks.map((w, i) => {
                const x = 40 + i * 70
                const y = 100 - (w.count / maxW) * 70
                return (
                  <g key={i}>
                    {i > 0 && <line x1={40 + (i-1)*70} y1={100 - (weeks[i-1].count / maxW)*70} x2={x} y2={y} stroke="#0d9488" strokeWidth="2" />}
                    <circle cx={x} cy={y} r="4" fill="#0d9488" />
                    <text x={x} y={y - 8} textAnchor="middle" fill="#111" fontSize="11">{w.count}</text>
                    <text x={x} y="115" textAnchor="middle" fill="#64748b" fontSize="10">{w.label}</text>
                  </g>
                )
              })}
            </svg>
          </div>

          <div style={{ background: '#f8fafc', borderRadius: 8, padding: 16 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Management takeaways</div>
            {takeaways.map((t, i) => <div key={i} style={{ fontSize: 13, color: '#334155', marginBottom: 4 }}>{t}</div>)}
          </div>

          <div style={{ marginTop: 32, fontSize: 11, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
            <span>INTERNAL / SALES PERFORMANCE / {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}</span>
            <span>01</span>
          </div>
        </div>

        {/* Page 2 - Account activity */}
        <div className="report-page" style={{ padding: 32, minHeight: 1000, pageBreakBefore: 'always' }}>
          <div style={{ background: '#0f172a', color: '#fff', padding: '20px 24px', margin: '-32px -32px 24px -32px' }}>
            <div style={{ color: '#14b8a6', fontSize: 13, fontWeight: 600, letterSpacing: 1 }}>RESPONSE DX</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>Account & provider activity</div>
            <div style={{ fontSize: 14, color: '#94a3b8', marginTop: 4 }}>Active status based on tests in the last 30 days</div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Accounts</div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 6 }}>{activeAccounts.length} active ({repClinics.length ? ((activeAccounts.length/repClinics.length)*100).toFixed(1) : 0}%) / {inactiveAccounts.length} inactive ({repClinics.length ? ((inactiveAccounts.length/repClinics.length)*100).toFixed(1) : 0}%)</div>
            <div style={{ height: 10, background: '#e2e8f0', borderRadius: 5 }}>
              <div style={{ height: 10, background: '#0d9488', borderRadius: 5, width: `${repClinics.length ? (activeAccounts.length/repClinics.length)*100 : 0}%` }} />
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Providers</div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 6 }}>{activeProviders.length} active ({repProviders.length ? ((activeProviders.length/repProviders.length)*100).toFixed(1) : 0}%) / {inactiveProviders.length} inactive ({repProviders.length ? ((inactiveProviders.length/repProviders.length)*100).toFixed(1) : 0}%)</div>
            <div style={{ height: 10, background: '#e2e8f0', borderRadius: 5 }}>
              <div style={{ height: 10, background: '#0d9488', borderRadius: 5, width: `${repProviders.length ? (activeProviders.length/repProviders.length)*100 : 0}%` }} />
            </div>
          </div>

          <div style={{ fontWeight: 600, marginBottom: 8 }}>Active accounts</div>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>All {activeAccounts.length} active accounts</div>
          {activeAccounts.map(c => (
            <div key={c.id} style={{ padding: '6px 10px', background: '#f8fafc', marginBottom: 2, fontSize: 13 }}>{c.name}</div>
          ))}
          {!activeAccounts.length && <div style={{ color: '#94a3b8', fontSize: 13 }}>None</div>}

          <div style={{ marginTop: 24, fontSize: 12, color: '#64748b' }}>Recommended focus: review inactive accounts for prior volume and reactivation potential.</div>

          <div style={{ marginTop: 32, fontSize: 11, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
            <span>INTERNAL / SALES PERFORMANCE / {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}</span>
            <span>02</span>
          </div>
        </div>

        {/* Page 3 - Account roster */}
        <div className="report-page" style={{ padding: 32, minHeight: 1000, pageBreakBefore: 'always' }}>
          <div style={{ background: '#0f172a', color: '#fff', padding: '20px 24px', margin: '-32px -32px 24px -32px' }}>
            <div style={{ color: '#14b8a6', fontSize: 13, fontWeight: 600, letterSpacing: 1 }}>RESPONSE DX</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>Account roster</div>
            <div style={{ fontSize: 14, color: '#94a3b8', marginTop: 4 }}>Active and inactive accounts</div>
          </div>

          <div style={{ background: '#0f172a', borderRadius: 8, padding: 16, color: '#fff' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <div style={{ color: '#14b8a6', fontSize: 13, marginBottom: 8 }}>Active ({activeAccounts.length})</div>
                {activeAccounts.map(c => <div key={c.id} style={{ fontSize: 12, padding: '3px 0' }}>{c.name}</div>)}
              </div>
              <div>
                <div style={{ color: '#f87171', fontSize: 13, marginBottom: 8 }}>Inactive ({inactiveAccounts.length})</div>
                {inactiveAccounts.map(c => <div key={c.id} style={{ fontSize: 12, padding: '3px 0' }}>{c.name}</div>)}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 32, fontSize: 11, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
            <span>INTERNAL / SALES PERFORMANCE / {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}</span>
            <span>03</span>
          </div>
        </div>

        {/* Page 4 - Provider roster */}
        <div className="report-page" style={{ padding: 32, minHeight: 1000, pageBreakBefore: 'always' }}>
          <div style={{ background: '#0f172a', color: '#fff', padding: '20px 24px', margin: '-32px -32px 24px -32px' }}>
            <div style={{ color: '#14b8a6', fontSize: 13, fontWeight: 600, letterSpacing: 1 }}>RESPONSE DX</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>Provider roster</div>
            <div style={{ fontSize: 14, color: '#94a3b8', marginTop: 4 }}>Active and inactive providers</div>
          </div>

          <div style={{ background: '#0f172a', borderRadius: 8, padding: 16, color: '#fff' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <div style={{ color: '#14b8a6', fontSize: 13, marginBottom: 8 }}>Active ({activeProviders.length})</div>
                {activeProviders.map(p => <div key={p.id} style={{ fontSize: 12, padding: '3px 0' }}>{formatName(p.name)}</div>)}
              </div>
              <div>
                <div style={{ color: '#f87171', fontSize: 13, marginBottom: 8 }}>Inactive ({inactiveProviders.length})</div>
                {inactiveProviders.slice(0, 40).map(p => <div key={p.id} style={{ fontSize: 12, padding: '3px 0' }}>{formatName(p.name)}</div>)}
                {inactiveProviders.length > 40 && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>+{inactiveProviders.length - 40} more</div>}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 32, fontSize: 11, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
            <span>INTERNAL / SALES PERFORMANCE / {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}</span>
            <span>04</span>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; }
          .report-page { page-break-after: always; }
          .report-page:last-child { page-break-after: auto; }
        }
      `}</style>
    </div>
  )
}
