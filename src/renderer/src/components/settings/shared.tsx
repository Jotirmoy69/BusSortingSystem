import { useState } from 'react'
import { toast } from 'sonner'
import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { FileInput } from '@astryxdesign/core/FileInput'
import type { Result } from '../../../../shared/types'

/** Runs an IPC call and shows its error. Resolves to the result only when it succeeded. */
export async function call<T extends Result>(request: Promise<T>, done?: string): Promise<T | null> {
  try {
    const result = await request
    if (!result.success) throw new Error(result.error || 'Something went wrong')
    if (done) toast.success(done)
    return result
  } catch (error) {
    toast.error((error as Error).message)
    return null
  }
}

export interface Confirmation {
  title: string
  description: string
  actionLabel: string
  run: () => Promise<unknown>
}

export function Confirm({ request, onClose }: { request: Confirmation | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <AlertDialog
      isOpen={request !== null}
      onOpenChange={(open) => !open && onClose()}
      title={request?.title ?? ''}
      description={request?.description ?? ''}
      actionLabel={request?.actionLabel ?? 'Confirm'}
      isActionLoading={busy}
      onAction={async () => {
        setBusy(true)
        await request?.run()
        setBusy(false)
        onClose()
      }}
    />
  )
}

/** A file picker that empties itself, so the same file can be chosen again. */
export function ExcelPicker({ label, onFile }: { label: string; onFile: (file: File) => Promise<void> }) {
  return (
    <FileInput
      label={label}
      accept=".xlsx"
      value={null}
      placeholder="Choose .xlsx file"
      onChange={(file) => {
        if (file instanceof File) onFile(file).catch((error: Error) => toast.error(error.message))
      }}
    />
  )
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
