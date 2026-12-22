import { Moon, Sun } from 'lucide-react'

import { Button } from './button.tsx'

const KEY = 'theme'

/** Runs before the first paint, so the page never flashes in the wrong theme. */
export const themeScript = `try{const t=localStorage.getItem('${KEY}');if(t)document.documentElement.dataset.theme=t}catch{}`

/** The theme follows the system until the player picks one here. */
export function ThemeSwitch() {
  const toggle = () => {
    const { dataset } = document.documentElement
    const isDark = dataset.theme
      ? dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches
    dataset.theme = isDark ? 'light' : 'dark'
    localStorage.setItem(KEY, dataset.theme)
  }
  return (
    <Button look="icon" aria-label="Switch between light and dark" onClick={toggle}>
      <Sun size={18} className="hidden dark:block" />
      <Moon size={18} className="dark:hidden" />
    </Button>
  )
}
