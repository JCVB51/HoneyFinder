import { createContext, useContext, useState, type ReactNode } from "react";

export type SearchArea = { zip: string; radius: number };
type Replay = { area: SearchArea; id: number };

type MapHistory = {
  recent: SearchArea | null;
  recordRecent: (area: SearchArea) => void;
  replay: Replay | null;
  reopen: (area: SearchArea) => void;
};

const Context = createContext<MapHistory | null>(null);

export function MapSearchProvider({ children }: { children: ReactNode }) {
  const [recent, recordRecent] = useState<SearchArea | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);

  function reopen(area: SearchArea) {
    setReplay(previous => ({ area, id: (previous?.id ?? 0) + 1 }));
  }

  return (
    <Context.Provider value={{ recent, recordRecent, replay, reopen }}>
      {children}
    </Context.Provider>
  );
}

export function useMapSearch() {
  const value = useContext(Context);
  if (!value) throw new Error("Map history requires the tab navigator.");
  return value;
}
