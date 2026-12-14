import { BrowserWindow, dialog, type WebContents } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { buildAssignmentReport, reportPrintOptions } from './assignmentReport'
import { logoPath } from './windows'



export async function exportAssignmentPdf(sender: WebContents, report: { shift?: string; buses?: unknown[] }) {
  if (!Array.isArray(report?.buses) || report.buses.length === 0) {
    return { success: false, error: 'There are no buses in this report' }
  }

  // Shift names are typed by the user; the report escapes them.
  const shift = String(report.shift || 'Assignment').slice(0, 100)
  const logo = existsSync(logoPath()) ? `data:image/png;base64,${readFileSync(logoPath()).toString('base64')}` : ''
  const html = buildAssignmentReport({ shift, buses: report.buses, logo })

  const owner = BrowserWindow.fromWebContents(sender)
  const options = {
    title: 'Export Assignment PDF',
    defaultPath: `${shift.replace(/[\\/:*?"<>|]/g, '-')} Shift Assignment.pdf`,
    filters: [{ name: 'PDF document', extensions: ['pdf'] }],
  }
  const choice = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options)
  if (choice.canceled || !choice.filePath) return { canceled: true }

  const pdfWindow = new BrowserWindow({
    ...(owner && { parent: owner }),
    show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  })
  try {
    await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    await writeFile(choice.filePath, await pdfWindow.webContents.printToPDF(reportPrintOptions))
    return { success: true, filePath: choice.filePath }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  } finally {
    if (!pdfWindow.isDestroyed()) pdfWindow.close()
  }
}
