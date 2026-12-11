import { File, Paths } from "expo-file-system";
import { useState } from "react";
import { Platform } from "react-native";

const storageKey = "honeyfinder-recent-searches.json";
const limit = 5;

function readHistory(): string[] {
  let raw: string | null;

  if (Platform.OS === "web") {
    raw = localStorage.getItem(storageKey);
  } else {
    const file = new File(Paths.document, storageKey);
    raw = file.exists ? file.textSync() : null;
  }

  if (raw === null) return [];

  const rows: unknown = JSON.parse(raw);

  if (
    !Array.isArray(rows) ||
    !rows.every(row => typeof row === "string")
  ) {
    return [];
  }

  return rows.filter(row => row.trim()).slice(0, limit);
}

function writeHistory(terms: string[]) {
  const data = JSON.stringify(terms);

  if (Platform.OS === "web") {
    localStorage.setItem(storageKey, data);
    return;
  }

  const pending = new File(Paths.document, storageKey + ".tmp");

  pending.writeSync(data);
  pending.moveSync(
    new File(Paths.document, storageKey),
    { overwrite: true }
  );
}

export function useRecentSearches() {
  const [history, setHistory] = useState<{
    recent: string[];
    sessionOnly: boolean;
  }>(() => {
    try {
      return {
        recent: readHistory(),
        sessionOnly: false,
      };
    } catch {
      return {
        recent: [],
        sessionOnly: true,
      };
    }
  });

  const { recent, sessionOnly } = history;

  function record(term: string) {
    if (!term.trim()) return;

    const key = term.toLowerCase();

    const next = [
      term,
      ...recent.filter(
        previous => previous.toLowerCase() !== key
      ),
    ].slice(0, limit);

    try {
      writeHistory(next);

      setHistory({
        recent: next,
        sessionOnly: false,
      });
    } catch {
      setHistory({
        recent: next,
        sessionOnly: true,
      });
    }
  }

  return { recent, record, sessionOnly };
}