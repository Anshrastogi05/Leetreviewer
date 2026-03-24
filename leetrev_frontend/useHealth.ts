import { useState, useEffect } from "react";
import { checkHealth } from "./api";

interface UseHealthReturn {
  connected: boolean;
}

export function useHealth(): UseHealthReturn {
  const [connected, setConnected] = useState<boolean>(false);

  useEffect(() => {
    async function ping(): Promise<void> {
      try {
        await checkHealth();
        setConnected(true);
      } catch {
        setConnected(false);
      }
    }

    ping();
    const id = setInterval(ping, 30_000);
    return () => clearInterval(id);
  }, []);

  return { connected };
}

