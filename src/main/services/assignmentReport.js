// Layout of the exported assignment PDF.

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

const styles = `
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; color: #1f2328; font-family: "Segoe UI", Arial, sans-serif; }
  header { display: flex; align-items: center; gap: 14px; padding-bottom: 12px; border-bottom: 3px solid #1f5c38; }
  header img { width: 60px; height: 60px; object-fit: contain; }
  .school { font-size: 11px; font-weight: 600; color: #1f5c38; text-transform: uppercase; letter-spacing: 0.06em; }
  h1 { margin: 1px 0 0; font-size: 22px; line-height: 1.25; }
  .meta { margin-left: auto; text-align: right; font-size: 11px; line-height: 1.6; color: #59636e; white-space: nowrap; }
  .meta strong { color: #1f2328; }
  table { width: 100%; margin-top: 12px; border-collapse: separate; border-spacing: 0; table-layout: fixed; }
  th { padding: 6px 10px; background: #1f5c38; color: #fff; font-size: 10px; font-weight: 600; text-align: left; text-transform: uppercase; letter-spacing: 0.06em; }
  th:first-child { border-radius: 5px 0 0 0; }
  th:last-child { border-radius: 0 5px 0 0; }
  td { padding: 6px 10px; border-bottom: 1px solid #d1d9e0; vertical-align: middle; }
  tbody tr:nth-child(even) td { background: #f4f7f5; }
  tr { break-inside: avoid; }
  td:first-child { border-left: 1px solid #d1d9e0; }
  td:last-child { border-right: 1px solid #d1d9e0; }
  .center { text-align: center; }
  .number { font-size: 19px; font-weight: 700; line-height: 1.2; }
  .gender { display: inline-block; min-width: 44px; padding: 1px 8px; border: 1px solid; border-radius: 20px; font-size: 10px; font-weight: 600; text-align: center; text-transform: capitalize; }
  .boys { color: #0550ae; background: #ddf4ff; border-color: #80ccff; }
  .girls { color: #99286e; background: #ffeff7; border-color: #ffadda; }
  .stands { font-size: 11.5px; line-height: 1.65; }
  .stand { display: inline-block; white-space: nowrap; }
  .stand:not(:last-child)::after { content: "•"; margin: 0 7px; color: #1f5c38; }
  .empty { color: #818b98; font-style: italic; }
`;

export function buildAssignmentReport({ shift, buses, logo, date = new Date() }) {
  const hasGender = buses.some((bus) => bus.gender);

  const rows = buses.map((bus) => {
    const stands = Array.isArray(bus.stands) && bus.stands.length
      ? bus.stands
        .map((stand) => `<span class="stand">${escapeHtml(stand.originalName || stand.name)}</span>`)
        .join(" ")
      : '<span class="empty">No stands</span>';
    const gender = bus.gender
      ? `<span class="gender ${bus.gender === "girls" ? "girls" : "boys"}">${escapeHtml(bus.gender)}</span>`
      : "";

    return `<tr>
      <td class="center number">${escapeHtml(bus.number || bus.id || "N/A")}</td>
      ${hasGender ? `<td class="center">${gender}</td>` : ""}
      <td class="stands">${stands}</td>
    </tr>`;
  }).join("");

  const printedOn = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(shift)} Shift Assignment</title><style>${styles}</style></head><body>
    <header>
      ${logo ? `<img src="${logo}" alt="">` : ""}
      <div>
        <div class="school">Bogura Cantonment Public School &amp; College</div>
        <h1>${escapeHtml(shift)} Shift Bus Assignment</h1>
      </div>
      <div class="meta"><strong>${printedOn}</strong><br>Total buses: ${new Set(buses.map((bus) => bus.number || bus.id)).size}</div>
    </header>
    <table>
      <colgroup><col style="width:64px">${hasGender ? '<col style="width:76px">' : ""}<col></colgroup>
      <thead><tr><th class="center">Bus</th>${hasGender ? '<th class="center">Group</th>' : ""}<th>Stands</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </body></html>`;
}

export const reportPrintOptions = {
  pageSize: "A4",
  printBackground: true,
  // Inches. The bottom margin leaves room for the page number.
  margins: { top: 0.4, bottom: 0.55, left: 0.4, right: 0.4 },
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate:
    '<div style="width:100%;font-size:8px;color:#818b98;text-align:center;font-family:Arial,sans-serif">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
};
