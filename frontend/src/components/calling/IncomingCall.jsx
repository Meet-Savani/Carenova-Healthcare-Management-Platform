import React from 'react';
import { useCall } from '../../contexts/CallContext';
import { Phone, Video, PhoneOff, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../ui/button';

const IncomingCall = () => {
  const { call, answerCall, rejectCall } = useCall();

  const isRinging = call.status === 'ringing';
  const showUI = call.status !== 'idle' && call.isReceivingCall && call.status !== 'connected';

  if (!showUI) return null;

  const getStatusText = () => {
    switch (call.status) {
      case 'ringing': return `Incoming ${call.callType} call...`;
      case 'rejected': return 'Call rejected';
      case 'cancelled': return 'Call cancelled';
      case 'ended': return 'Call ended';
      default: return '';
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -40, scale: 0.95 }}
        animate={{ opacity: 1, y: 20, scale: 1 }}
        exit={{ opacity: 0, y: -40, scale: 0.95 }}
        className="fixed top-0 left-1/2 -translate-x-1/2 z-[9999] w-full max-w-xs sm:max-w-sm px-4"
      >
        <div className="bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl border border-white/20 dark:border-white/10 shadow-2xl rounded-2xl p-5 sm:p-6 flex flex-col items-center gap-4 overflow-hidden">
          {isRinging && (
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
          )}

          <div className="relative">
            <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center transition-colors shadow-inner ${
                isRinging ? 'bg-primary/10 animate-pulse ring-4 ring-primary/10' : 'bg-red-500/10'
            }`}>
              {call.callType === 'video' ? (
                <Video className={`w-6 h-6 sm:w-7 sm:h-7 ${isRinging ? 'text-primary' : 'text-red-500'}`} />
              ) : (
                <Phone className={`w-6 h-6 sm:w-7 sm:h-7 ${isRinging ? 'text-primary' : 'text-red-500'}`} />
              )}
            </div>
            {isRinging && (
                 <motion.div 
                    animate={{ scale: [1, 1.4, 1], opacity: [0.3, 0, 0.3] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute inset-0 rounded-2xl bg-primary/20 -z-10"
                 />
            )}
          </div>
          
          <div className="text-center space-y-1.5 min-w-0 max-w-full">
            <h3 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">{call.name || 'Care Provider'}</h3>
            <p className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block ${
                isRinging ? 'bg-primary/10 text-primary animate-pulse' : 'bg-red-500/10 text-red-500'
            }`}>
              {getStatusText()}
            </p>
          </div>

          {isRinging && (
            <div className="flex gap-3 w-full justify-center mt-1">
                <Button 
                    variant="destructive" 
                    size="sm" 
                    className="rounded-xl flex-1 h-10 sm:h-11 text-xs sm:text-sm font-semibold shadow-md gap-1.5"
                    onClick={rejectCall}
                >
                  <PhoneOff className="w-4 h-4" /> Decline
                </Button>
                <Button 
                    variant="default" 
                    size="sm" 
                    className="rounded-xl flex-1 h-10 sm:h-11 text-xs sm:text-sm font-semibold bg-emerald-500 hover:bg-emerald-600 shadow-md gap-1.5"
                    onClick={answerCall}
                >
                  <Check className="w-4 h-4" /> Accept
                </Button>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default IncomingCall;
