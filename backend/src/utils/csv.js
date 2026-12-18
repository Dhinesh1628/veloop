function cell(value) {
  let text = value == null ? '' : String(value);
  // Excel runs cells that start with these as formulas (even after leading whitespace)
  if (/^\s*[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function toCsv(headers, rows) {
  return [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}
