import { useState, useEffect, useRef } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { 
  MessageSquare, User, Search, 
  Send, Image as ImageIcon, FileText, 
  Video, MoreVertical, Phone, Video as VideoIcon,
  ChevronLeft, Loader2, CheckCircle2,
  X, Maximize2, Download
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import socket from "@/utils/socket";
import { useParams, useNavigate } from "react-router-dom";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";

const downloadFile = (url, name) => {
  const link = document.createElement("a");
  link.href = url;
  link.download = name || "download";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const MessageBubble = ({ m, isMe, onSelectMedia, onDownload }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={`flex ${isMe ? "justify-end" : "justify-start"} mb-6 relative group`}
    >
      <div className={`max-w-[85%] md:max-w-[70%] transition-colors duration-300 p-0 relative border shadow-sm ${
        isMe 
          ? "bg-primary text-primary-foreground rounded-2xl shadow-lg shadow-primary/20 border-primary" 
          : "bg-card text-foreground rounded-2xl border-border shadow-sm"
      }`}>
        {m.type === "text" && <div className="p-4"><p className="text-sm font-medium leading-relaxed break-words">{m.message}</p></div>}
        
        {m.type === "call" && (
            <div className={`p-4 flex items-center gap-4 rounded-2xl ${isMe ? "bg-white/10" : "bg-muted/50"}`}>
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm shrink-0 ${
                    isMe ? "bg-white/20 text-white" : "bg-card text-primary border border-border"
                }`}>
                    {m.message.includes("Video") ? <VideoIcon className="w-6 h-6" /> : <Phone className="w-6 h-6" />}
                </div>
                <div className="flex-1 min-w-0">
                    <p className={`text-sm font-black tracking-tight ${isMe ? "text-primary-foreground" : "text-foreground"}`}>
                        {m.message}
                    </p>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mt-1 ${isMe ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
                        {m.message.includes("Missed") || m.message.includes("Rejected") || m.message.includes("Cancelled") ? "Incomplete" : "Voice/Video Session"}
                    </p>
                </div>
            </div>
        )}

        {m.type === "image" && (
            <div className={`space-y-2 w-full max-w-[220px] p-2 rounded-2xl ${isMe ? "bg-white/5" : "bg-muted/40"}`}>
              <div className="relative rounded-xl overflow-hidden cursor-zoom-in group/img border border-border/50" onClick={() => onSelectMedia(m)}>
                <img src={m.fileUrl} alt="sent" className="w-full max-h-40 object-cover hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                   <Maximize2 className="text-white w-6 h-6" />
                </div>
              </div>
               <Button variant="outline" size="sm" className={`w-full rounded-xl border-border/20 text-[10px] h-8 transition-all ${isMe ? "bg-white/10 text-white hover:bg-white/20 border-white/10" : "bg-muted text-foreground hover:bg-muted/80"}`} onClick={() => onDownload(m.fileUrl, m.fileName)}>
                 <Download className="w-3.5 h-3.5 mr-1.5" /> Download
               </Button>
            </div>
        )}

        {m.type === "video" && (
            <div className={`space-y-2 w-full max-w-[220px] p-2 rounded-2xl ${isMe ? "bg-white/5" : "bg-muted/40"}`}>
              <video controls className="w-full rounded-xl bg-black shadow-xl max-h-40">
                <source src={m.fileUrl} />
              </video>
               <Button variant="outline" size="sm" className={`w-full rounded-xl border-border/20 text-[10px] h-8 transition-all ${isMe ? "bg-white/10 text-white hover:bg-white/20 border-white/10" : "bg-muted text-foreground hover:bg-muted/80"}`} onClick={() => onDownload(m.fileUrl, m.fileName)}>
                 <Download className="w-3.5 h-3.5 mr-1.5" /> Download
               </Button>
            </div>
        )}

           {m.type === "pdf" && (
            <div className={`flex flex-col gap-3 p-3 w-full max-w-[220px] rounded-2xl ${isMe ? "bg-white/10" : "bg-muted/40"}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ef4444] shadow-md shadow-red-500/20 flex items-center justify-center text-white shrink-0">
                  <FileText className="w-5 h-5" strokeWidth={2.5} />
                </div>
                <div className="flex-1 min-w-0">
                   <p className={`font-black text-xs truncate leading-tight ${isMe ? "text-primary-foreground" : "text-foreground"}`}>{m.fileName || "document.pdf"}</p>
                   <p className={`text-[9px] uppercase font-black tracking-widest mt-0.5 ${isMe ? "text-primary-foreground/70" : "text-muted-foreground"}`}>PDF</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                 <Button variant="ghost" size="sm" className={`flex-1 h-9 rounded-xl text-[10px] font-black gap-1.5 transition-all ${isMe ? "text-primary-foreground hover:bg-white/10" : "text-foreground hover:bg-muted"}`} onClick={() => window.open(m.fileUrl, '_blank')}>
                   <Maximize2 className="w-3.5 h-3.5" /> Open
                 </Button>
                <Button size="sm" className={`flex-1 h-9 rounded-xl text-[10px] font-black gap-1.5 border-none shadow-sm transition-all ${isMe ? "bg-white/20 hover:bg-white/30 text-white" : "bg-primary/10 hover:bg-primary/20 text-primary"}`} onClick={() => onDownload(m.fileUrl, m.fileName)}>
                  <Download className="w-3.5 h-3.5" /> Save
                </Button>
              </div>
            </div>
          )}

        <div className="px-3 pb-2 flex justify-end">
          <span className={`text-[9px] font-black uppercase tracking-widest opacity-80 ${isMe ? "text-primary-foreground/85" : "text-muted-foreground"}`}>
            {format(new Date(m.createdAt), 'hh:mm a')}
          </span>
        </div>
      </div>
    </motion.div>
  );
};

import { useCall } from "@/contexts/CallContext";

export default function ConsultationChats() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { callUser } = useCall();
  const queryClient = useQueryClient();
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgInput, setMsgInput] = useState("");
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState(null);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [acceptType, setAcceptType] = useState("*");
  const scrollRef = useRef();
  const fileInputRef = useRef(null);

  const { data: chats, isLoading: chatsLoading } = useQuery({
    queryKey: ["my-consultation-chats", user?._id],
    queryFn: async () => {
      const response = await api.get("/chat/my-chats");
      return response.data || [];
    },
  });

  const [chatCreating, setChatCreating] = useState(false);
  useEffect(() => {
    if (!appointmentId || !chats) return;

    const existingChat = chats.find(c => 
      (typeof c.appointmentId === 'object' ? c.appointmentId?._id === appointmentId : c.appointmentId === appointmentId)
    );

    if (existingChat) {
      setSelectedChat(existingChat);
    } else if (!chatCreating) {
      setChatCreating(true);
      api.get(`/chat/${appointmentId}`)
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ["my-consultation-chats"] });
        })
        .catch((err) => {
          console.error("Failed to create chat:", err);
          const msg = err.response?.data?.message || "Could not start chat. Ensure the appointment is approved.";
          toast({ title: "Chat Error", description: msg, variant: "destructive" });
        })
        .finally(() => setChatCreating(false));
    }
  }, [appointmentId, chats, chatCreating, queryClient, toast]);

  const { data: initialMessages } = useQuery({
    queryKey: ["chat-messages", selectedChat?._id],
    queryFn: async () => {
      const response = await api.get(`/chat/messages/${selectedChat._id}`);
      return response.data;
    },
    enabled: !!selectedChat?._id,
  });

  useEffect(() => {
    if (!selectedChat?._id) return;
    const markRead = async () => {
      await api.put(`/chat/messages/${selectedChat._id}/read`);
      queryClient.invalidateQueries({ queryKey: ["my-consultation-chats"] });
    };
    markRead();
  }, [selectedChat?._id, queryClient]);

  useEffect(() => {
    if (initialMessages) setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    if (!selectedChat?._id) return;
    socket.emit("join_chat", selectedChat._id);
    const onMsg = (newMsg) => {
      if (newMsg.chatId === selectedChat._id) {
        setMessages((prev) => {
          if (prev.find(m => m._id === newMsg._id)) return prev;
          return [...prev, newMsg];
        });
        api.put(`/chat/messages/${selectedChat._id}/read`);
      } else {
        queryClient.invalidateQueries({ queryKey: ["my-consultation-chats"] });
      }
    };
    socket.on("receive_message", onMsg);
    return () => socket.off("receive_message", onMsg);
  }, [selectedChat?._id, queryClient]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const onSend = async (e) => {
    e.preventDefault();
    if (!msgInput.trim() || !selectedChat) return;
    try {
      const res = await api.post("/chat/messages", { 
        chatId: selectedChat._id, 
        message: msgInput, 
        type: "text" 
      });
      setMessages(prev => {
        if (prev.find(m => m._id === res.data._id)) return prev;
        return [...prev, res.data];
      });
      socket.emit("send_message", { ...res.data, chatId: selectedChat._id });
      setMsgInput("");
    } catch (err) {
      toast({ title: "Message Failed", variant: "destructive" });
    }
  };

  const initGlobalCall = (type) => {
    const otherParticipant = getOtherParticipant(selectedChat);
    if (!otherParticipant) return;
    callUser(otherParticipant._id, otherParticipant.fullName, type, selectedChat._id);
  };

  const triggerFileUpload = (type) => {
    switch(type) {
      case 'image': setAcceptType('image/*'); break;
      case 'video': setAcceptType('video/*'); break;
      case 'pdf': setAcceptType('application/pdf'); break;
      default: setAcceptType('*');
    }
    setShowAttachmentMenu(false);
    // Timeout to ensure state updates accept attribute before click
    setTimeout(() => {
      if (fileInputRef.current) fileInputRef.current.click();
    }, 0);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    const isPdf = file.type === 'application/pdf';

    if (!isImage && !isVideo && !isPdf) {
      toast({ title: "Unsupported File", description: "Please upload a valid Image, Video, or PDF.", variant: "destructive" });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast({ title: "File too large", description: "Maximum file size is 50MB.", variant: "destructive" });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setPreview({ name: file.name, type: isPdf ? 'pdf' : isVideo ? 'video' : 'image', loading: true });

    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploadRes = await api.post("/chat/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      // Clear input value so same file can be uploaded again if needed
      if (fileInputRef.current) fileInputRef.current.value = "";

      const res = await api.post("/chat/messages", {
        chatId: selectedChat._id,
        type: uploadRes.data.type,
        fileUrl: uploadRes.data.url,
        fileName: uploadRes.data.name,
      });

      setMessages((prev) => {
        if (prev.find(m => m._id === res.data._id)) return prev;
        return [...prev, res.data];
      });
      socket.emit("send_message", { ...res.data, chatId: selectedChat._id });
      setPreview(null);
    } catch (err) {
      console.error(err);
      toast({ title: "Upload Failed", description: "Something went wrong during upload. Please try again.", variant: "destructive" });
      setPreview(null);
    }
  };



  const filteredChats = chats?.filter(chat => {
    const other = chat.participants.find(p => p._id !== user?._id);
    return other?.fullName?.toLowerCase().includes(search.toLowerCase());
  });

  const getOtherParticipant = (chat) => chat?.participants.find(p => p._id !== user?._id);

  const totalUnread = chats?.reduce((acc, chat) => acc + (chat.unreadCount || 0), 0) || 0;



  return (
    <DashboardLayout role={user?.role}>
      <div className="max-w-[1400px] mx-auto h-[calc(100dvh-130px)] min-h-[440px] bg-card rounded-2xl shadow-sm border border-border overflow-hidden flex">
        
        {/* Left Sidebar - Chat List */}
        <aside className={`w-full md:w-[320px] border-r border-border flex flex-col bg-muted/30 ${selectedChat ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
             <div className="flex items-center justify-between">
                <div>
                   <h2 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
                    Messages 
                    {totalUnread > 0 && (
                      <span className="bg-red-500 text-white text-[10px] h-5 w-5 rounded-full flex items-center justify-center shadow-sm">
                        {totalUnread}
                      </span>
                    )}
                  </h2>
                </div>
             </div>
             <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input 
                  placeholder="Search..." 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-12 pl-12 rounded-2xl border-none bg-card shadow-sm focus:ring-primary/20 font-bold text-sm text-foreground"
                />
             </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 space-y-2 pb-8 custom-scrollbar">
             {chatsLoading ? (
               <div className="flex flex-col items-center justify-center h-full">
                  <HeartbeatLoader />
               </div>
             ) : filteredChats?.length === 0 ? (
               <div className="text-center py-20">
                  <MessageSquare className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">No Active Channels</p>
               </div>
             ) : (
               filteredChats.map((chat) => {
                 const other = getOtherParticipant(chat);
                 const isActive = selectedChat?._id === chat._id;
                 const hasUnread = chat.unreadCount > 0;

                 return (
                    <motion.div 
                      key={chat._id}
                      onClick={() => setSelectedChat(chat)}
                      whileHover={{ x: 5 }}
                      className={`p-4 rounded-[1.5rem] cursor-pointer transition-all flex items-center gap-4 ${
                        isActive ? 'bg-primary text-primary-foreground shadow-xl shadow-primary/20' : 'bg-transparent hover:bg-card text-muted-foreground'
                      }`}
                    >
                     <div className="relative">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg ${
                          isActive ? 'bg-primary-foreground/20' : 'bg-muted text-muted-foreground'
                        }`}>
                          {other?.fullName?.charAt(0)}
                        </div>
                       <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-card" />
                     </div>
                     <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-0.5">
                           <p className={`font-black text-sm truncate ${isActive ? 'text-primary-foreground' : 'text-foreground'}`}>{other?.fullName}</p>
                           <span className={`text-[9px] font-bold uppercase ${isActive ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>
                             {chat.lastMessage ? format(new Date(chat.updatedAt), 'HH:mm') : ''}
                           </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className={`text-xs truncate max-w-[140px] pr-2 ${hasUnread && !isActive ? 'font-bold text-foreground' : isActive ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                            {chat.lastMessage?.message || (chat.lastMessage?.type === 'image' ? 'Sent an image' : chat.lastMessage?.type === 'pdf' ? 'Sent a document' : 'Started session')}
                          </p>
                         {hasUnread && !isActive && (
                           <span className="w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0 animate-pulse shadow-lg shadow-red-500/20">
                             {chat.unreadCount}
                           </span>
                         )}
                       </div>
                     </div>
                   </motion.div>
                 );
               })
             )}
          </div>
        </aside>

        {/* Right Section - Active Chat */}
        <main className={`flex-1 flex flex-col bg-background border-l border-border ${!selectedChat ? 'hidden md:flex items-center justify-center' : 'flex'}`}>
          {!selectedChat ? (
            <div className="text-center space-y-6 max-w-sm px-10">
               <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto">
                  <MessageSquare className="w-10 h-10 text-muted-foreground/40" />
               </div>
               <div>
                 <h3 className="text-2xl font-black text-foreground">Direct Messages</h3>
                 <p className="text-muted-foreground text-sm font-medium mt-2 leading-relaxed">
                   Select a contact from the left sidebar to start a conversation.
                 </p>
               </div>
            </div>
          ) : (
            <>
              {/* Header */}
              <header className="px-4 sm:px-8 py-4 flex items-center justify-between gap-2 border-b border-border bg-card shadow-sm">
                 <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <Button variant="ghost" size="icon" className="md:hidden rounded-full shrink-0" onClick={() => setSelectedChat(null)}>
                       <ChevronLeft className="w-6 h-6" />
                    </Button>
                     <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-lg sm:text-xl shadow-md shrink-0">
                       {getOtherParticipant(selectedChat)?.fullName?.charAt(0)}
                    </div>
                    <div className="min-w-0">
                       <h4 className="font-black text-foreground tracking-tight leading-tight truncate">{getOtherParticipant(selectedChat)?.fullName}</h4>
                    </div>
                 </div>
                 <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                    <Button variant="ghost" size="icon" className="rounded-xl h-9 w-9 sm:h-10 sm:w-10 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" onClick={() => initGlobalCall('audio')}><Phone className="w-5 h-5" /></Button>
                    <Button variant="ghost" size="icon" className="rounded-xl h-9 w-9 sm:h-10 sm:w-10 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" onClick={() => initGlobalCall('video')}><VideoIcon className="w-5 h-5" /></Button>
                    <div className="h-6 w-px bg-border mx-1 sm:mx-2" />
                    <Button variant="ghost" size="icon" className="rounded-xl h-9 w-9 sm:h-10 sm:w-10 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" onClick={() => setSelectedChat(null)}><X className="w-5 h-5" /></Button>
                 </div>
              </header>

              {/* Chat Body */}
              <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-6 sm:py-8 bg-muted/20 custom-scrollbar">
                 <AnimatePresence>
                   {messages.map((m, i) => <MessageBubble key={m._id || `msg-${i}`} m={m} isMe={m.senderId === user?._id} onSelectMedia={setSelectedMedia} onDownload={downloadFile} />)}
                 </AnimatePresence>
                 <div ref={scrollRef} className="h-4" />
              </div>

              {/* Input Area */}
              <footer className="px-4 sm:px-8 py-4 sm:py-6 bg-card border-t border-border shadow-[0_-10px_40px_rgba(0,0,0,0.02)]">
                {preview && (
                  <motion.div 
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="mb-4 p-3 sm:p-4 bg-muted/50 rounded-2xl flex items-center justify-between border border-dashed border-border"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                       <div className="w-10 h-10 bg-card rounded-lg flex items-center justify-center text-primary shadow-sm border border-border shrink-0">
                          {preview.loading ? <HeartbeatLoader size="sm" /> : 
                           preview.type === 'pdf' ? <FileText className="w-5 h-5 text-red-500" /> : 
                           preview.type === 'video' ? <Video className="w-5 h-5 text-blue-500" /> : 
                           <ImageIcon className="w-5 h-5" />}
                       </div>
                       <div className="min-w-0">
                          <p className="text-xs font-black text-foreground truncate max-w-[180px]">{preview.name}</p>
                          <p className="text-[9px] uppercase font-bold tracking-widest text-muted-foreground">{preview.loading ? "Uploading..." : "Ready"}</p>
                       </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setPreview(null)} className="rounded-full w-8 h-8 hover:bg-muted text-muted-foreground shrink-0">
                       <X className="w-4 h-4" />
                    </Button>
                  </motion.div>
                )}
                
                <form onSubmit={onSend} className="flex items-center gap-2 sm:gap-3">
                    <div className="relative flex gap-2">
                     <Input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept={acceptType} />
                     <Button type="button" variant="ghost" size="icon" onClick={() => setShowAttachmentMenu(!showAttachmentMenu)} className={`h-11 w-11 sm:h-12 sm:w-12 rounded-[1.25rem] transition-all shadow-sm flex-shrink-0 border ${showAttachmentMenu ? 'bg-foreground text-background border-foreground' : 'bg-muted/40 border-border text-muted-foreground hover:bg-foreground hover:text-background'}`}>
                       <MoreVertical className="w-5 h-5" />
                     </Button>
                     
                     <AnimatePresence>
                       {showAttachmentMenu && (
                         <>
                           <div className="fixed inset-0 z-40" onClick={() => setShowAttachmentMenu(false)} />
                           <motion.div 
                             initial={{ opacity: 0, y: 10, scale: 0.95 }}
                             animate={{ opacity: 1, y: 0, scale: 1 }}
                             exit={{ opacity: 0, y: 10, scale: 0.95 }}
                             className="absolute bottom-full left-0 mb-4 z-50 min-w-[200px] bg-popover rounded-3xl shadow-2xl border border-border p-2 overflow-hidden"
                           >
                             <div className="flex flex-col gap-1">
                               <button type="button" onClick={() => triggerFileUpload('image')} className="flex items-center gap-3 px-4 py-3 hover:bg-muted rounded-2xl transition-colors text-left group">
                                 <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-colors">
                                   <ImageIcon className="w-5 h-5" />
                                 </div>
                                 <span className="font-bold text-sm text-foreground">Send Image</span>
                               </button>
                               <button type="button" onClick={() => triggerFileUpload('video')} className="flex items-center gap-3 px-4 py-3 hover:bg-muted rounded-2xl transition-colors text-left group">
                                 <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center group-hover:bg-purple-500 group-hover:text-white transition-colors">
                                   <Video className="w-5 h-5" />
                                 </div>
                                 <span className="font-bold text-sm text-foreground">Send Video</span>
                               </button>
                               <button type="button" onClick={() => triggerFileUpload('pdf')} className="flex items-center gap-3 px-4 py-3 hover:bg-muted rounded-2xl transition-colors text-left group">
                                 <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-colors">
                                   <FileText className="w-5 h-5" />
                                 </div>
                                 <span className="font-bold text-sm text-foreground">Send PDF</span>
                               </button>
                             </div>
                           </motion.div>
                         </>
                       )}
                     </AnimatePresence>
                   </div>
                    <Input 
                     placeholder="Type a message..." 
                     value={msgInput}
                     onChange={(e) => setMsgInput(e.target.value)}
                     className="h-11 sm:h-12 flex-1 min-w-0 rounded-[1.25rem] border border-border bg-background font-bold px-4 sm:px-6 shadow-sm focus-visible:ring-primary/20 text-sm text-foreground"
                    />
                   <Button type="submit" disabled={!msgInput.trim() && !preview} className="h-11 w-11 sm:h-12 sm:w-12 rounded-[1.25rem] bg-primary text-primary-foreground shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all flex-shrink-0">
                      <Send className="w-5 h-5" />
                   </Button>
                </form>
              </footer>
            </>
          )}
        </main>
      </div>

      <AnimatePresence>
        {selectedMedia && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-2xl flex items-center justify-center p-6"
          >
            <button className="absolute top-10 right-10 text-white/30 hover:text-white transition-all" onClick={() => setSelectedMedia(null)}>
              <X className="w-12 h-12" />
            </button>
            <div className="max-w-5xl w-full flex flex-col items-center justify-center">
              <img src={selectedMedia.fileUrl} className="max-h-[80vh] w-auto rounded-[2rem] shadow-2xl border-8 border-white/10" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
