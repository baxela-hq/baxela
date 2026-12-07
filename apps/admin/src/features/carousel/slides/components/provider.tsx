import React, { useState } from 'react'
import useDialogState from '@/hooks/use-dialog-state'
import { type CarouselSlide } from '../data/schema'

type SlidesDialogType = 'add' | 'edit' | 'delete' | 'sort'

type SlidesContextType = {
  open: SlidesDialogType | null
  setOpen: (str: SlidesDialogType | null) => void
  currentRow: CarouselSlide | null
  setCurrentRow: React.Dispatch<React.SetStateAction<CarouselSlide | null>>
}

const SlidesContext = React.createContext<SlidesContextType | null>(null)

export function Provider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<SlidesDialogType>(null)
  const [currentRow, setCurrentRow] = useState<CarouselSlide | null>(null)

  return (
    <SlidesContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </SlidesContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSlides = () => {
  const menuLinksContext = React.useContext(SlidesContext)

  if (!menuLinksContext) {
    throw new Error('useSlides has to be used within <SlidesContext>')
  }

  return menuLinksContext
}
