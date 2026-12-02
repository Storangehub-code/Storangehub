import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const DEFAULT_FOLDERS = [
  { id: 'hospice', name: 'Hospice + PCR Testing' },
  { id: 'patient-ed', name: 'Patient Education' },
  { id: 'sample-reports', name: 'Sample Reports' },
  { id: 'sample-req', name: 'Sample Requisitions' },
  { id: 'catalyst', name: 'Catalyst Dashboard Account Mgmt' },
  { id: 'pcr-report', name: 'How to Read a PCR Report' },
  { id: 'activation', name: 'RDX Immediate Account Activation' },
  { id: 'synovi', name: 'ResponseDx SynoviFact' },
]

const BUCKET = 'training'

function displayName(name) {
  if (!name) return ''
  return name.replace(/^\d+_/, '').replace(/_/g, ' ')
}
function folderKey(name) {
  return (name || 'misc').replace(/[^a-zA-Z0-9 _-]/g, '').replace(/\s+/g, ' ').trim() || 'misc'
}


export default function Training({ role }) {
  const [folders, setFolders] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rdx_folders')) || DEFAULT_FOLDERS } catch { return DEFAULT_FOLDERS }
  })
  const [docs, setDocs] = useState([])
  const [openFolder, setOpenFolder] = useState(null)
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [showUpload, setShowUpload] = useState(false)
  const [upload, setUpload] = useState({ name: '', folder: '', file: null })
  const [busy, setBusy] = useState(false)

  useEffect(() => { localStorage.setItem('rdx_folders', JSON.stringify(folders)) }, [folders])

  const loadDocs = async () => {
    const { data, error } = await supabase.storage.from(BUCKET).list('', { limit: 1000 })
    if (error) { console.error('list root', error); return }
    const all = []
    for (const item of data || []) {
      if (item.id) {
        all.push({ name: item.name, folder: '', path: item.name, ...item })
      } else {
        const { data: files, error: fe } = await supabase.storage.from(BUCKET).list(item.name, { limit: 1000 })
        if (fe) console.error('list folder', item.name, fe)
        for (const f of files || []) {
          if (f.id) all.push({ name: f.name, folder: item.name, path: `${item.name}/${f.name}`, ...f })
        }
      }
    }
    setDocs(all)
  }

  useEffect(() => { loadDocs() }, [])

  const canManage = role === 'global_admin'

  const addFolder = () => {
    if (!newFolderName.trim()) return
    setFolders([...folders, { id: Date.now().toString(), name: newFolderName.trim() }])
    setNewFolderName('')
    setShowNewFolder(false)
  }

  const handleUpload = async () => {
    if (!upload.name || !upload.folder || !upload.file) return alert('Name, folder, and file required')
    setBusy(true)
    try {
      const folder = folders.find(f => f.id === upload.folder)
      const folderName = folderKey(folder?.name)
      const safeName = upload.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const path = `${folderName}/${Date.now()}_${safeName}`
      const { error } = await supabase.storage.from(BUCKET).upload(path, upload.file, { upsert: false })
      if (error) throw error
      alert('Uploaded to ' + path)
      await loadDocs()
      setUpload({ name: '', folder: '', file: null })
      setShowUpload(false)
    } catch (err) {
      alert('Upload failed: ' + err.message)
    }
    setBusy(false)
  }

  const removeDoc = async (path) => {
    const { error } = await supabase.storage.from(BUCKET).remove([path])
    if (error) return alert(error.message)
    await loadDocs()
  }

  const download = async (doc) => {
    const { data, error } = await supabase.storage.from(BUCKET).download(doc.path)
    if (error) return alert(error.message)
    const url = URL.createObjectURL(data)
    const a = document.createElement('a')
    a.href = url
    a.download = doc.name
    a.click()
    URL.revokeObjectURL(url)
  }

  const folderDocs = openFolder ? docs.filter(d => d.folder === folderKey(openFolder.name)) : []

  if (openFolder) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="btn secondary" onClick={() => setOpenFolder(null)}>← Back</button>
            <h2 style={{ margin: 0 }}>{openFolder.name}</h2>
          </div>
          {canManage && <button className="btn" onClick={() => { setUpload({ name: '', folder: openFolder.id, file: null }); setShowUpload(true) }}>+ Upload Document</button>}
        </div>
        <div className="card">
          {folderDocs.length === 0 && <p style={{ color: '#6b7280' }}>No documents in this folder yet.</p>}
          {folderDocs.map(d => (
            <div key={d.path} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #1f2937' }}>
              <div style={{ color: '#14b8a6', fontWeight: 500 }}>{displayName(d.name)}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn secondary btn-sm" onClick={() => download(d)}>Download</button>
                {canManage && <button className="btn secondary btn-sm" style={{ color: '#ef4444' }} onClick={() => removeDoc(d.path)}>Delete</button>}
              </div>
            </div>
          ))}
        </div>

        {showUpload && (
          <div className="modal-overlay" onClick={() => !busy && setShowUpload(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h3>Upload Document</h3>
              <input placeholder="Document name" value={upload.name} onChange={e => setUpload({ ...upload, name: e.target.value })} style={{ width: '100%', marginBottom: 8 }} />
              <input type="file" onChange={e => setUpload({ ...upload, file: e.target.files[0] })} style={{ marginBottom: 12 }} />
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button className="btn secondary" onClick={() => setShowUpload(false)} disabled={busy}>Cancel</button>
                <button className="btn" onClick={handleUpload} disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Training & Documents</h2>
          <p style={{ color: '#9ca3af', margin: '4px 0 0' }}>Important docs, requisitions, and guides</p>
        </div>
        {canManage && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn secondary" onClick={() => setShowNewFolder(true)}>+ New Folder</button>
            <button className="btn" onClick={() => { setUpload({ name: '', folder: '', file: null }); setShowUpload(true) }}>+ Upload Document</button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {folders.map(f => (
          <div key={f.id} onClick={() => setOpenFolder(f)} className="card" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, padding: 16 }}>
            <span style={{ fontSize: 28 }}>📁</span>
            <div>
              <div style={{ fontWeight: 600 }}>{f.name}</div>
              <div style={{ fontSize: 12, color: '#6b7280' }}>{docs.filter(d => d.folder === folderKey(f.name)).length} docs</div>
            </div>
          </div>
        ))}
      </div>

      {showNewFolder && (
        <div className="modal-overlay" onClick={() => setShowNewFolder(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>New Folder</h3>
            <input placeholder="Folder name" value={newFolderName} onChange={e => setNewFolderName(e.target.value)} style={{ width: '100%', marginBottom: 12 }} />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn secondary" onClick={() => setShowNewFolder(false)}>Cancel</button>
              <button className="btn" onClick={addFolder}>Create</button>
            </div>
          </div>
        </div>
      )}

      {showUpload && (
        <div className="modal-overlay" onClick={() => !busy && setShowUpload(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Upload Document</h3>
            <input placeholder="Document name" value={upload.name} onChange={e => setUpload({ ...upload, name: e.target.value })} style={{ width: '100%', marginBottom: 8 }} />
            <select value={upload.folder} onChange={e => setUpload({ ...upload, folder: e.target.value })} style={{ width: '100%', marginBottom: 8 }}>
              <option value="">Select folder</option>
              {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <input type="file" onChange={e => setUpload({ ...upload, file: e.target.files[0] })} style={{ marginBottom: 12 }} />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn secondary" onClick={() => setShowUpload(false)} disabled={busy}>Cancel</button>
              <button className="btn" onClick={handleUpload} disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
