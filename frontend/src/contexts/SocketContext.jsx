import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { SOCKET_BASE_URL } from '@/utils/runtimeConfig';

const SocketContext = createContext(undefined);
const SOCKET_URL = SOCKET_BASE_URL;

const DATA_UPDATE_QUERY_KEYS = {
  appointments: [
    'appointments',
    'doctor-all-appointments',
    'admin-stats',
    'admin-detailed-stats',
    'admin-appointments',
    'admin-all-appointments',
    'admin-recent-appointments',
    'recent-appointments',
    'booked-slots',
    'doctor-appointed-patients',
    'doctor-patient-history',
    'patient-all-appointments',
    'patient-recent-appointments',
    'appointment',
    'public-stats',
  ],
  payments: [
    'payments',
    'patient-payments',
    'doctor-payments',
    'admin-payments',
    'patient-prescriptions',
    'my-prescriptions',
    'admin-all-prescriptions',
    'patient-all-appointments',
    'patient-recent-appointments',
    'doctor-all-appointments',
    'admin-all-appointments',
    'admin-recent-appointments',
    'admin-stats',
    'admin-detailed-stats',
    'appointment',
  ],
  prescriptions: [
    'patient-prescriptions',
    'my-prescriptions',
    'doctor-prescriptions',
    'all-prescriptions',
    'admin-all-prescriptions',
    'patient-all-appointments',
    'patient-recent-appointments',
    'doctor-all-appointments',
    'admin-all-appointments',
  ],
  doctors: [
    'doctors-public',
    'all-doctors-public',
    'admin-doctors',
    'doctors-for-booking',
    'doctor-self',
    'doctor-me-profile',
    'doctor-self-history',
    'doctor-quick-stats',
    'admin-stats',
    'admin-detailed-stats',
    'public-stats',
    'booked-slots',
  ],
  unavailability: [
    'doctor-unavailability',
    'booked-slots',
    'admin-leaves',
  ],
  hospital_timing: [
    'hospital-timing',
    'hospital-timing-effective',
    'booked-slots',
  ],
  users: [
    'admin-patients',
    'admin-stats',
    'admin-detailed-stats',
    'admin-doctors',
    'doctors-public',
    'all-doctors-public',
    'doctor-all-appointments',
    'admin-all-appointments',
    'doctor-patient-history',
    'my-consultation-chats',
    'admin-all-chats',
    'public-stats',
  ],
  vitals: [
    'me',
    'patient-data',
    'doctor-all-appointments',
    'doctor-patient-history',
    'patient-all-appointments',
    'doctor-prescriptions',
    'my-prescriptions',
    'patient-prescriptions',
    'admin-patients',
  ],
  content: [
    'services',
    'admin-services',
    'blogs-public',
    'all-blogs-public',
    'admin-blogs',
    'doctor-blogs',
    'blog',
    'faq',
    'admin-faqs',
    'public-stats',
  ],
  chats: [
    'chats',
    'my-consultation-chats',
    'admin-all-chats',
    'chat-messages',
  ],
  reviews: [
    'doctor-reviews',
    'admin-doctors',
    'doctors-public',
    'all-doctors-public',
    'doctor-me-profile',
    'patient-all-appointments',
    'doctor-all-appointments',
    'admin-all-appointments',
    'public-stats',
  ],
};

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const [socketInstance, setSocketInstance] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const listenersRef = useRef(new Map());
  const userIdRef = useRef(user?._id);
  const queryClient = useQueryClient();

  useEffect(() => {
    userIdRef.current = user?._id;
    if (socketRef.current?.connected && user?._id) {
      socketRef.current.emit('register_user', user._id);
    }
  }, [user?._id]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
      timeout: 10000,
    });

    socketRef.current = socket;
    setSocketInstance(socket);

    // Replay any listeners registered by child providers before socket connected
    listenersRef.current.forEach((callbacks, event) => {
      callbacks.forEach((cb) => socket.on(event, cb));
    });

    socket.on('connect', () => {
      setIsConnected(true);
      if (userIdRef.current) {
        socket.emit('register_user', userIdRef.current);
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', () => {
      setIsConnected(false);
    });

    const pendingKeys = new Set();
    let flushTimer = null;

    const flushInvalidations = () => {
      flushTimer = null;
      if (pendingKeys.size === 0) return;
      const keysToFlush = Array.from(pendingKeys);
      pendingKeys.clear();
      keysToFlush.forEach((queryKey) => {
        queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
      });
    };

    const scheduleInvalidation = (queryKey) => {
      pendingKeys.add(queryKey);
      if (!flushTimer) {
        flushTimer = setTimeout(flushInvalidations, 100);
      }
    };

    socket.on('data_updated', (data) => {
      if (!data?.type) return;
      const keys = DATA_UPDATE_QUERY_KEYS[data.type] || [];
      keys.forEach((key) => scheduleInvalidation([key]));

      if (data.type === 'vitals' && data.patientId) {
        scheduleInvalidation(['patient-data', data.patientId]);
        if (userIdRef.current && String(data.patientId) === String(userIdRef.current)) {
          window.dispatchEvent(new CustomEvent('carenova:refresh-user'));
        }
      }

      if (data.type === 'users' && data.userId && userIdRef.current && String(data.userId) === String(userIdRef.current)) {
        window.dispatchEvent(new CustomEvent('carenova:refresh-user'));
      }

      if (data.type === 'doctors' && data.userId && userIdRef.current && String(data.userId) === String(userIdRef.current)) {
        window.dispatchEvent(new CustomEvent('carenova:refresh-user'));
      }

      if (data.type === 'chats') {
        window.dispatchEvent(new CustomEvent('carenova:refresh-unread-chats'));
      }
    });

    socket.on('receive_message', () => {
      scheduleInvalidation(['chats']);
      scheduleInvalidation(['my-consultation-chats']);
      scheduleInvalidation(['admin-all-chats']);
      scheduleInvalidation(['chat-messages']);
      window.dispatchEvent(new CustomEvent('carenova:refresh-unread-chats'));
    });

    return () => {
      if (flushTimer) clearTimeout(flushTimer);
      socket.disconnect();
      socketRef.current = null;
      setSocketInstance(null);
      setIsConnected(false);
    };
  }, [queryClient]);

  const emit = useCallback((event, data) => {
    socketRef.current?.emit(event, data);
  }, []);

  const on = useCallback((event, callback) => {
    if (!listenersRef.current.has(event)) {
      listenersRef.current.set(event, new Set());
    }
    const set = listenersRef.current.get(event);
    if (!set.has(callback)) {
      set.add(callback);
      socketRef.current?.on(event, callback);
    }
  }, []);

  const off = useCallback((event, callback) => {
    const set = listenersRef.current.get(event);
    if (set) {
      set.delete(callback);
    }
    socketRef.current?.off(event, callback);
  }, []);

  return (
    <SocketContext.Provider value={{ socket: socketInstance, isConnected, emit, on, off }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
