import { useEffect, useState } from 'react';
import { api } from '../services/api';

export function useMeasurements(deviceId) {
  const [measurements, setMeasurements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .getMeasurements({ deviceId })
      .then((res) => {
        if (alive) setMeasurements(res.data);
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
  }, [deviceId]);

  return { measurements, loading, error, setMeasurements };
}