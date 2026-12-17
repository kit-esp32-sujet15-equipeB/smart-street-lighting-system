import { useEffect, useState } from 'react';
import { api } from '../services/api';

export function useLamps() {
  const [lamps, setLamps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .getLamps()
      .then((res) => {
        if (alive) setLamps(res.data);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { lamps, loading, error, setLamps };
}