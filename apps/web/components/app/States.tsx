export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-16 text-ink-3">
      <span className="size-2 animate-pulse rounded-full bg-grow" />
      {label}…
    </div>
  );
}

export function Problem({ message, children }: { message: string; children?: React.ReactNode }) {
  return (
    <div role="alert" className="card my-10">
      <p className="font-medium text-attn">{message}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
