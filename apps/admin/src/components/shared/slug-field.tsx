import { useEffect, useRef, useState } from 'react'
import { LockIcon, PencilIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { slugify } from '@/shared/lib/slug'

type SlugFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  /** The title the slug is generated from. */
  source: string
  /** True while the title is being edited (or on create). */
  autoGenerate?: boolean
  /** Published records keep their URL until the admin unlocks it. */
  locked?: boolean
  previewUrl?: string
  placeholder?: string
  error?: string
}

/**
 * Shared slug input: live-generates from the title while the record is a
 * draft, locks the URL once it is published, and normalizes on blur. The
 * backend re-sanitizes and de-duplicates on every save.
 */
export function SlugField({
  id,
  label,
  value,
  onChange,
  source,
  autoGenerate = false,
  locked = false,
  previewUrl,
  placeholder,
  error,
}: SlugFieldProps) {
  const { t, tAction } = useAppTranslation('shared/common')
  const [editing, setEditing] = useState(false)
  const [manual, setManual] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const lastSource = useRef(source)

  useEffect(() => {
    if (lastSource.current === source) return
    lastSource.current = source

    if (!autoGenerate || manual || locked) return

    const next = slugify(source)
    if (next !== value) onChange(next)
  }, [source, autoGenerate, manual, locked, value, onChange])

  const editable = !locked || editing

  const handleChange = (next: string) => {
    // Clearing the field re-enables generation from the next title edit.
    setManual(next !== '')
    onChange(next)
  }

  return (
    <div className='grid gap-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Label htmlFor={id}>{label}</Label>
        {locked && !editing ? (
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => setConfirmOpen(true)}
          >
            <PencilIcon className='me-1 size-3.5' />
            {t('slug.edit')}
          </Button>
        ) : null}
      </div>

      <Input
        id={id}
        value={value}
        readOnly={!editable}
        aria-readonly={!editable}
        placeholder={placeholder}
        className={!editable ? 'bg-muted' : undefined}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={() => onChange(slugify(value))}
      />

      {locked && !editing ? (
        <p className='flex items-center gap-1 text-xs text-muted-foreground'>
          <LockIcon className='size-3' />
          {t('slug.locked')}
        </p>
      ) : null}

      {previewUrl ? (
        <p className='break-all text-xs text-muted-foreground'>{previewUrl}</p>
      ) : null}

      {error ? (
        <p className='text-sm font-medium text-destructive'>{error}</p>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('slug.published-warning-title')}
        desc={t('slug.published-warning-description')}
        confirmText={t('slug.published-warning-confirm')}
        cancelBtnText={tAction('cancel')}
        handleConfirm={() => {
          setEditing(true)
          setManual(true)
          setConfirmOpen(false)
        }}
      />
    </div>
  )
}
