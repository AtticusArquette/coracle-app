// Which terminal jobs are finished. With an account the browser remembers them. A guest's are
// kept for the tab, so closing it loses them, unless they log in first.
const KEY = "coracle.jobs";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const kept = () => localStorage;
const tabOnly = () => sessionStorage;

function read(store: () => Store): string[] {
  try {
    return JSON.parse(store().getItem(KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function write(store: () => Store, jobs: string[]): void {
  try {
    store().setItem(KEY, JSON.stringify(jobs));
  } catch {
    /* storage unavailable: the ticks last until the page closes */
  }
}

export const finishedJobs = (guest: boolean) => read(guest ? tabOnly : kept);
export const saveJobs = (guest: boolean, jobs: string[]) => write(guest ? tabOnly : kept, jobs);

/** Call on login: what a guest finished in this tab is theirs to keep. */
export function keepGuestJobs(from: () => Store = tabOnly, to: () => Store = kept): void {
  const jobs = read(from);
  if (!jobs.length) return;
  write(to, [...new Set([...read(to), ...jobs])]);
  try {
    from().removeItem(KEY);
  } catch {
    /* it goes when the tab does */
  }
}
