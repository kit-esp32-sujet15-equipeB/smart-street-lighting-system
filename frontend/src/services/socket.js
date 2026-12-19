import { io } from 'socket.io-client';

let socket = null;

export function connectSocket() {
  if (socket) return socket;

  const url = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

  socket = io(url, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
    autoConnect: true,
  });

  socket.on('connect', () => {
    console.log('[socket] connecté', socket.id);
  });

  socket.on('connect_error', (err) => {
    console.warn('[socket] erreur connexion :', err.message);
  });

  socket.on('disconnect', (reason) => {
    console.log('[socket] déconnecté :', reason);
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}