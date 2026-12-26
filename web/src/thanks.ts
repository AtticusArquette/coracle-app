// When to show the Ko-fi note: from the second login in this browser, until you say not to.
// The count stays in the browser, so the server has nothing new to know about anyone.
const KEY = "coracle.thanks";
type Store = Pick<Storage, "getItem" | "setItem">;

/** Call once for each login. True if the note should show. */
export function countLogin(store: () => Store = () => localStorage): boolean {
  try {
    const saved = store().getItem(KEY);
    if (saved === "never") return false;
    const logins = (Number(saved) || 0) + 1;
    store().setItem(KEY, String(logins));
    return logins > 1;
  } catch {
    return false; // storage unavailable: it couldn't be told to stop, so never start
  }
}

export function neverAgain(store: () => Store = () => localStorage): void {
  try {
    store().setItem(KEY, "never");
  } catch {
    /* storage unavailable: countLogin doesn't show it then either */
  }
}
