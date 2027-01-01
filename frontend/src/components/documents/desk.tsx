/** Grey desk under a printed document, so the sheet shows its real edges on screen. */
export function Desk({ children }: { children: React.ReactNode }) {
  return <div className="flex justify-center bg-rail max-md:-mx-4 max-md:px-2 max-md:py-4 md:rounded-panel md:p-8 print:block print:bg-transparent print:p-0">{children}</div>;
}
