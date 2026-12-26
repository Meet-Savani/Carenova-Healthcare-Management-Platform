import React, { useEffect } from 'react';
import { useCall } from '../../contexts/CallContext';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Maximize, Minimize } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../ui/button';

const CallInterface = () => {
  const { 
    call, 
    stream,
    pcRemoteStream,
    myVideo, 
    userVideo, 
    callDuration, 
    isMuted, 
    isVideoOff, 
    endCall, 
    cancelCall, 
    toggleMute, 
    toggleVideo 
  } = useCall();

  const isCalling = call.status === 'calling';
  const isConnected = call.status === 'connected';
  const isRinging = call.status === 'ringing';
  const isEnded = ['ended', 'rejected', 'cancelled'].includes(call.status);

  // Robust sync of streams to video elements
  useEffect(() => {
    if (isConnected && userVideo.current && pcRemoteStream) {
        userVideo.current.srcObject = pcRemoteStream;
    }
  }, [isConnected, pcRemoteStream]);

  useEffect(() => {
    if (myVideo.current && stream) {
        myVideo.current.srcObject = stream;
    }
  }, [stream]);

  if (call.status === 'idle' || (call.isReceivingCall && !isConnected && !isEnded)) return null;

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusDisplay = () => {
    if (call.status === 'calling') return 'Calling...';
    if (call.status === 'connected') return formatTime(callDuration);
    if (call.status === 'rejected') return 'Call Rejected';
    if (call.status === 'cancelled') return 'Call Cancelled';
    if (call.status === 'ended') return 'Call Ended';
    return 'Connecting...';
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[10000] bg-zinc-950 flex flex-col items-center justify-center text-white overflow-hidden"
      >
        {/* Background Ambient Glow */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/20 blur-[120px] rounded-full animate-pulse" />
            <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '1s' }} />
        </div>

        {/* Header / Info */}
        <div className="absolute top-6 sm:top-8 left-0 right-0 z-20 flex flex-col items-center gap-1.5 px-4 text-center">
            <motion.div 
                initial={{ y: -16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="px-3 py-1 rounded-full bg-white/5 border border-white/10 backdrop-blur-md"
            >
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/65">
                    {call.callType} call secured
                </p>
            </motion.div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-2 truncate max-w-full">
                {call.name || 'Care Provider'}
            </h2>
            <p className={`text-sm font-medium transition-colors duration-300 ${isEnded ? 'text-red-400' : 'text-primary/85'}`}>
                {getStatusDisplay()}
            </p>
        </div>

        {/* Main Viewport */}
        <div className="relative w-full h-full flex items-center justify-center">
          {call.callType === 'video' ? (
                isConnected ? (
                    <div className="w-full h-full relative">
                        <video
                            playsInline
                            ref={userVideo}
                            autoPlay
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/45 pointer-events-none" />
                    </div>
                ) : (
                    <div className="flex flex-col items-center">
                        <div className="relative">
                            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center backdrop-blur-xl relative z-10 shadow-xl">
                                <Video className="w-10 h-10 sm:w-12 sm:h-12 text-primary animate-pulse" />
                            </div>
                            <motion.div 
                                animate={{ scale: [1, 1.4, 1], opacity: [0.22, 0, 0.22] }}
                                transition={{ repeat: Infinity, duration: 2.8 }}
                                className="absolute inset-0 rounded-3xl bg-primary/30 -z-10"
                            />
                        </div>
                    </div>
                )
          ) : (
            <div className="flex flex-col items-center">
                <div className="relative">
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center backdrop-blur-xl relative z-10 shadow-xl">
                        <Mic className="w-10 h-10 sm:w-12 sm:h-12 text-primary animate-pulse" />
                    </div>
                    {(isCalling || isRinging) && (
                        <motion.div 
                            animate={{ scale: [1, 1.5, 1], opacity: [0.25, 0, 0.25] }}
                            transition={{ repeat: Infinity, duration: 2.5 }}
                            className="absolute inset-0 rounded-3xl bg-primary/25 -z-10"
                        />
                    )}
                </div>
            </div>
          )}

          {/* Local Video - Floating Window */}
          {call.callType === 'video' && stream && (
            <motion.div 
                layout
                drag
                dragConstraints={{ left: -240, right: 240, top: -260, bottom: 260 }}
                className="absolute top-24 right-4 sm:top-28 sm:right-6 w-24 h-32 sm:w-36 sm:h-48 bg-zinc-900 rounded-2xl overflow-hidden border border-white/15 shadow-xl z-50 group cursor-move"
            >
              <video
                playsInline
                muted
                ref={myVideo}
                autoPlay
                className={`w-full h-full object-cover transition-opacity duration-300 ${isVideoOff ? 'opacity-0' : 'opacity-100'}`}
              />
              {isVideoOff && (
                <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
                    <VideoOff className="w-6 h-6 text-white/30" />
                </div>
              )}
              <div className="absolute bottom-2 left-2 bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity">
                 You
              </div>
            </motion.div>
          )}
        </div>

        {/* Controls Panel */}
        <motion.div 
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="absolute bottom-6 sm:bottom-10 left-0 right-0 z-50 flex flex-col items-center gap-3 px-4"
        >
          {!isEnded && (
            <div className="flex gap-3 sm:gap-5 items-center bg-white/10 border border-white/15 backdrop-blur-2xl px-4 py-2.5 sm:px-6 sm:py-3 rounded-full shadow-2xl">
                <Button
                    variant="ghost"
                    size="icon"
                    className={`rounded-full w-11 h-11 sm:w-12 sm:h-12 p-0 transition-colors ${isMuted ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white/10 text-white hover:bg-white/20'}`}
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                >
                    {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </Button>

                <Button
                    variant="destructive"
                    size="icon"
                    className="rounded-full w-12 h-12 sm:w-14 sm:h-14 p-0 shadow-lg shadow-red-500/35 hover:scale-105 transition-transform active:scale-95 flex items-center justify-center"
                    onClick={isCalling ? cancelCall : endCall}
                    aria-label={isCalling ? 'Cancel call' : 'End call'}
                >
                    <PhoneOff className="w-5 h-5 sm:w-6 sm:h-6" />
                </Button>

                {call.callType === 'video' && (
                  <Button
                      variant="ghost"
                      size="icon"
                      className={`rounded-full w-11 h-11 sm:w-12 sm:h-12 p-0 transition-colors ${isVideoOff ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white/10 text-white hover:bg-white/20'}`}
                      onClick={toggleVideo}
                      aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                  >
                      {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                  </Button>
                )}
            </div>
          )}
          
          <div className="flex items-center gap-2 text-white/40 text-[10px] sm:text-xs font-semibold tracking-wider uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            End-to-end encrypted
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default CallInterface;
