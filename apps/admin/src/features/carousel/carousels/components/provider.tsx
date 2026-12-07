import React, { useState } from 'react'
import useDialogState from '@/hooks/use-dialog-state'
import { type Carousel } from '../data/schema'

type CarouselsDialogType = 'add' | 'edit' | 'delete' | 'sort'

type CarouselsContextType = {
  open: CarouselsDialogType | null
  setOpen: (str: CarouselsDialogType | null) => void
  currentRow: Carousel | null
  setCurrentRow: React.Dispatch<React.SetStateAction<Carousel | null>>
}

const CarouselsContext = React.createContext<CarouselsContextType | null>(null)

export function Provider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<CarouselsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<Carousel | null>(null)

  return (
    <CarouselsContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </CarouselsContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCarousels = () => {
  const menusContext = React.useContext(CarouselsContext)

  if (!menusContext) {
    throw new Error('useCarousels has to be used within <CarouselsContext>')
  }

  return menusContext
}
