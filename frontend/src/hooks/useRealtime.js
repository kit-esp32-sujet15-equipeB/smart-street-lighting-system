import { useEffect, useRef } from 'react';
import { connectSocket } from '../services/socket';

/**
 * Hook temps réel.
 * - Si Socket.IO est disponible : écoute les événements.
 * - Sinon : fallback polling toutes les 3s.
 *
 * @param {Object} handlers
 * @param {Function} handlers.onMeasurement  (measurement) => void
 * @param {Function} handlers.onAlert        (alert) => void
 * @param {Function} handlers.onLampUpdate   (lamp) => void
 * @param {Function} handlers.pollFallback   () => void  appelé toutes les 3s si socket échoue
 */
export function useRealtime({
  onMeasurement,
  onAlert,
  onLampUpdate,
  pollFallback,
  pollInterval = 3000,
}) {
  const handlersRef = useRef({ onMeasurement, onAlert, onLampUpdate, pollFallback });
  handlersRef.current = { onMeasurement, onAlert, onLampUpdate, pollFallback };

  useEffect(() => {
    const socket = connectSocket();
    let socketConnected = false;
    let pollTimer = null;

    function startPolling() {
      if (pollTimer || !handlersRef.current.pollFallback) return;
      pollTimer = setInterval(() => {
        handlersRef.current.pollFallback?.();
      }, pollInterval);
    }

    function stopPolling() {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    }

    function onConnect() {
      socketConnected = true;
      stopPolling();
    }

    function onDisconnect() {
      socketConnected = false;
      startPolling();
    }

    function handleMeasurement(data) {
      handlersRef.current.onMeasurement?.(data);
    }
    function handleAlert(data) {
      handlersRef.current.onAlert?.(data);
    }
    function handleLampUpdate(data) {
      handlersRef.current.onLampUpdate?.(data);
    }

    if (socket.connected) {
      socketConnected = true;
    } else {
      // On laisse 3s à socket pour se connecter avant de démarrer le polling
      const t = setTimeout(() => {
        if (!socket.connected) startPolling();
      }, 3000);
      // Cleanup si le composant se démonte avant
      var initialTimeout = t;
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('measurement:new', handleMeasurement);
    socket.on('alert:new', handleAlert);
    socket.on('lamp:update', handleLampUpdate);

    return () => {
      if (typeof initialTimeout !== 'undefined') clearTimeout(initialTimeout);
      stopPolling();
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('measurement:new', handleMeasurement);
      socket.off('alert:new', handleAlert);
      socket.off('lamp:update', handleLampUpdate);
    };
  }, [pollInterval]);
}