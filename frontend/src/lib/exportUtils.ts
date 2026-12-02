export type ExportFormat = 'csv' | 'excel' | 'pdf';

export interface ExportTableOptions {
  filenamePrefix: string;
  title: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
  format: ExportFormat;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTodayStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Parse a CSV string into headers + rows for Excel/PDF conversion.
 */
export function parseCsvString(csvText: string): { headers: string[]; rows: string[][] } {
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (ch === '"') {
      if (inQuotes && csvText[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      if (current.trim().length > 0) lines.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) lines.push(current);

  const parseLine = (line: string): string[] => {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (ch === ',' && !quoted) {
        cells.push(cell);
        cell = '';
      } else {
        cell += ch;
      }
    }
    cells.push(cell);
    return cells;
  };

  if (lines.length === 0) return { headers: [], rows: [] };
  const [first, ...rest] = lines;
  return {
    headers: parseLine(first),
    rows: rest.map(parseLine),
  };
}

export function exportTabularData({
  filenamePrefix,
  title,
  headers,
  rows,
  format,
}: ExportTableOptions): void {
  const dateStr = getTodayStr();

  if (format === 'csv' || format === 'excel') {
    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob([csvContent], {
      type: format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/vnd.ms-excel',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenamePrefix}-${dateStr}.${format === 'csv' ? 'csv' : 'xls'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  // PDF via print-ready HTML window
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #0f172a; }
    h1 { color: #1e40af; font-size: 20px; margin: 0 0 4px 0; }
    .meta { color: #64748b; font-size: 12px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 12px; }
    th { background-color: #f1f5f9; font-weight: 600; color: #334155; }
    tr:nth-child(even) td { background-color: #f8fafc; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">Generated on ${new Date().toLocaleDateString('en-IN')} • Dream Byte Solutions CRM</div>
  <table>
    <thead>
      <tr>${headers.map((h) => `<th>${escapeHtml(String(h))}</th>`).join('')}</tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell ?? '—'))}</td>`).join('')}</tr>`
        )
        .join('')}
    </tbody>
  </table>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;

  printWindow.document.write(htmlContent);
  printWindow.document.close();
}

export function exportCsvTextAsFormat(
  csvText: string,
  filenamePrefix: string,
  title: string,
  format: ExportFormat
): void {
  const { headers, rows } = parseCsvString(csvText);
  exportTabularData({ filenamePrefix, title, headers, rows, format });
}
