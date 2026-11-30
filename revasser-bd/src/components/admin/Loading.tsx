// Shown the moment a menu item is clicked, while the next screen's data is being read.
export function Loading() {
  const block = "animate-pulse rounded bg-[#dcdcde] motion-reduce:animate-none";
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true">
        <div className={`h-7 w-44 ${block}`} />
        <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className={`h-20 ${block}`} />)}
        </div>
        <div className={`mt-4 h-64 ${block}`} />
      </div>
    </div>
  );
}
