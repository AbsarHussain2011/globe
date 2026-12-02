import { filteredQuakes } from '../state';

export function exportCsv(): void {
  const rows: (string | number | null)[][] = [['magnitude', 'place', 'depth_km', 'time_utc', 'lon', 'lat', 'url']];
  for (const f of filteredQuakes()) {
    rows.push([f.properties.mag, f.properties.place, f.geometry.coordinates[2], new Date(f.properties.time).toISOString(), f.geometry.coordinates[0], f.geometry.coordinates[1], f.properties.url]);
  }
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `globeover-earthquakes-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function initExport(): void {
  document.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'csv') exportCsv();
    if (act === 'pdf') window.print();
  });
}
