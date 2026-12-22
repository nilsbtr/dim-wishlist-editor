/** Says below a field what is wrong with it. The field refers to it by `id`. */
export const FieldError = ({ id, children }: { id: string; children: string }) => (
  <p id={id} role="alert" className="mt-1.5 text-note font-medium text-trash">
    {children}
  </p>
)
