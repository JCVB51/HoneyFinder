import { File, Paths } from "expo-file-system";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import type { Seller } from "./api";

export type SavedSeller = Pick<Seller, "id" | "name" | "zip">;
const storageKey = "honeyfinder-saved-sellers.json";

async function readBookmarks(): Promise<SavedSeller[]> {
  let raw: string | null;
  if (Platform.OS === "web") {
    raw = localStorage.getItem(storageKey);
  } else {
    const file = new File(Paths.document, storageKey);
    raw = file.exists ? await file.text() : null;
  }
  if (raw === null) return [];
  const rows: unknown = JSON.parse(raw);
  if (!Array.isArray(rows) || !rows.every(row =>
    row && Number.isInteger(row.id) && typeof row.name === "string" && typeof row.zip === "string"
  )) throw new Error("Invalid bookmark file");
  return rows;
}

async function writeBookmarks(rows: SavedSeller[]) {
  const data = JSON.stringify(rows);
  if (Platform.OS === "web") {
    localStorage.setItem(storageKey, data);
    return;
  }
  const pending = new File(Paths.document, storageKey + ".tmp");
  await pending.write(data);
  await pending.move(new File(Paths.document, storageKey), { overwrite: true });
}

type Bookmarks = {
  sellers: SavedSeller[] | null;
  busy: boolean;
  error: string | null;
  reload: () => void;
  toggle: (seller: SavedSeller) => Promise<void>;
};
const Context = createContext<Bookmarks | null>(null);

export function SavedSellersProvider({ children }: { children: ReactNode }) {
  const [sellers, setSellers] = useState<SavedSeller[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const writing = useRef(false);

  useEffect(() => {
    let active = true;
    readBookmarks().then(rows => {
      if (active) setSellers(rows);
    }).catch(() => {
      if (active) setError("Couldn’t read your saved sellers on this device.");
    });
    return () => { active = false; };
  }, [attempt]);

  function reload() {
    setError(null);
    setAttempt(value => value + 1);
  }

  async function toggle({ id, name, zip }: SavedSeller) {
    if (!sellers || writing.current) return;
    writing.current = true;
    setBusy(true);
    setError(null);
    const next = sellers.some(s => s.id === id)
      ? sellers.filter(s => s.id !== id)
      : [{ id, name, zip }, ...sellers];
    try {
      await writeBookmarks(next);
      setSellers(next);
    } catch {
      setError("Couldn’t update Saved on this device. Tap the bookmark to try again.");
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  return (
    <Context.Provider value={{ sellers, busy, error, reload, toggle }}>
      {children}
    </Context.Provider>
  );
}

export function useSavedSellers() {
  const value = useContext(Context);
  if (!value) throw new Error("Saved sellers requires its provider.");
  return value;
}
