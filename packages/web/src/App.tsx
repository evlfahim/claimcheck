import { useEffect, useMemo, useState } from 'react';

interface ClaimResult {
  file: string;
  line: number;
  column: number;
  kind: string;
  text: string;
  status: 'verified' | 'stale' | 'unverifiable';
  detail?: string;
}
interface Report {
  summary: { files: number; claims: number; verified: number; stale: number; unverifiable: number };
  results: ClaimResult[];
}

type Filter = 'all' | 'verified' | 'stale' | 'unverifiable';

const STATUS_ORDER = ['stale', 'unverifiable', 'verified'] as const;

export default function App() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [fileFilter, setFileFilter] = useState<string>('all');

  useEffect(() => {
    fetch('/report.json')
      .then(r => { if (!r.ok) throw new Error(`failed to load report.json (${r.status})`); return r.json(); })
      .then((r: Report) => setReport(r))
      .catch(e => setError(String(e.message ?? e)));
  }, []);

  const files = useMemo(() => report ? [...new Set(report.results.map(r => r.file))].sort() : [], [report]);

  const visible = useMemo(() => {
    if (!report) return [];
    return report.results.filter(r =>
      (filter === 'all' || r.status === filter) &&
      (fileFilter === 'all' || r.file === fileFilter)
    );
  }, [report, filter, fileFilter]);

  const byFile = useMemo(() => {
    const map = new Map<string, ClaimResult[]>();
    for (const r of visible) {
      if (!map.has(r.file)) map.set(r.file, []);
      map.get(r.file)!.push(r);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [visible]);

  const loadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    f.text().then(t => {
      try { setReport(JSON.parse(t)); setError(null); }
      catch { setError('invalid JSON file'); }
    });
  };

  if (error) return <main className="page"><h1>ClaimCheck</h1><p className="error">{error}</p><p className="hint">Run <code>claimcheck check &lt;path&gt; --json &gt; packages/web/public/report.json</code> or load a report via the file picker.</p></main>;
  if (!report) return <main className="page"><h1>ClaimCheck</h1><p>Loading report…</p></main>;

  const s = report.summary;
  return (
    <main className="page">
      <header>
        <h1>ClaimCheck</h1>
        <label className="file-picker">Load report JSON <input type="file" accept="application/json" onChange={loadFile} /></label>
      </header>

      <section className="summary">
        <div className="stat"><span className="num">{s.files}</span><span className="lbl">files</span></div>
        <div className="stat"><span className="num">{s.claims}</span><span className="lbl">claims</span></div>
        <div className="stat ok"><span className="num">{s.verified}</span><span className="lbl">verified</span></div>
        <div className="stat bad"><span className="num">{s.stale}</span><span className="lbl">stale</span></div>
        <div className="stat warn"><span className="num">{s.unverifiable}</span><span className="lbl">unverifiable</span></div>
      </section>

      <section className="controls">
        <div className="filters">
          {(['all', 'stale', 'unverifiable', 'verified'] as Filter[]).map(f => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
        <select value={fileFilter} onChange={e => setFileFilter(e.target.value)}>
          <option value="all">All files</option>
          {files.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      </section>

      {byFile.length === 0 && <p className="hint">No claims match the current filters.</p>}

      {byFile.map(([file, claims]) => (
        <section key={file} className="doc">
          <h2>{file} <span className="count">{claims.length} claim{claims.length === 1 ? '' : 's'}</span></h2>
          <table>
            <thead><tr><th>Status</th><th>Kind</th><th>Claim</th><th>Location</th><th>Detail</th></tr></thead>
            <tbody>
              {claims.map((c, i) => (
                <tr key={i} className={`row-${c.status}`}>
                  <td><span className={`badge ${c.status}`}>{c.status}</span></td>
                  <td><code>{c.kind}</code></td>
                  <td className="claim-text"><code>{c.text}</code></td>
                  <td><a href={`#${file}:${c.line}`} title={`${file}:${c.line}:${c.column}`}>{file}:{c.line}:{c.column}</a></td>
                  <td className="detail">{c.detail ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
