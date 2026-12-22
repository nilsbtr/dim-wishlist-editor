interface CorrectionProps {
  typed: string
  corrected: string
}

/** Says that the results are for something else than what is in the field. */
export const Correction = ({ typed, corrected }: CorrectionProps) => (
  <p className="min-w-0 text-small text-quiet">
    Nothing for “{typed.trim()}”. Showing{' '}
    <b className="font-semibold text-accent-ink">“{corrected}”</b>.
  </p>
)
