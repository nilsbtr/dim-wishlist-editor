import { Moon, Sun } from 'lucide-react'

import { Button } from './button.tsx'
import { Hint } from './hint.tsx'

const KEY = 'theme'

/** Runs before the first paint, so the page never flashes in the wrong theme. */
export const themeScript = `try{const t=localStorage.getItem('${KEY}');if(t)document.documentElement.dataset.theme=t}catch{}`

/** The app is dark until the player asks for the light theme. */
export function toggleTheme() {
  const { dataset } = document.documentElement
  dataset.theme = dataset.theme === 'light' ? 'dark' : 'light'
  localStorage.setItem(KEY, dataset.theme)
}

export function ThemeSwitch() {
  return (
    <Hint text="Switch between light and dark">
      <Button
        look="icon"
        size="small"
        aria-label="Switch between light and dark"
        onClick={toggleTheme}
      >
        <Sun size={17} className="hidden dark:block" />
        <Moon size={17} className="dark:hidden" />
      </Button>
    </Hint>
  )
}
