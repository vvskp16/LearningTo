/**
 * Every page arrives with a short fade up (design-system "Motion"), so moving between places reads as one app
 * rather than a sharp cut. The sidebar sits in the layout and stays still. Reduced motion skips it.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
