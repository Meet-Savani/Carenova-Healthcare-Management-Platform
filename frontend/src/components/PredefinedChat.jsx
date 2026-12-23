import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import chatData from "@/data/chat_questions.json";
import { Send, Bot, User, RotateCcw } from "lucide-react";

export default function PredefinedChat() {
  const { user } = useAuth();
  const firstName = user?.fullName?.split(" ")[0] || "there";
  const LOCAL_STORAGE_KEY = "careCompanionChatHistory";

  const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0][0].toUpperCase();
  };
  
  const [messages, setMessages] = useState(() => {
    // 1. Check local storage for existing chat on mount
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error("Failed to load chat history", e);
    }
    return [];
  });
  
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef(null);

  // Initial greeting and default options
  const defaultOptions = chatData.slice(0, 5); // First 5 questions

  useEffect(() => {
    // On mount, add the welcome message if empty
    if (messages.length === 0) {
      const initialMessage = [
        {
          id: Date.now(),
          role: "bot",
          text: `Hello, ${firstName}! How can I assist you today?`,
          options: defaultOptions,
        },
      ];
      setMessages(initialMessage);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(initialMessage));
    }
  }, []);

  useEffect(() => {
    // 2. Persist to local storage whenever messages update
    if (messages.length > 0) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(messages));
    }
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleSelectOption = (questionObj, customUserText = null) => {
    // 1. Add user message (either custom typed or exact question string)
    const userMsg = {
      id: Date.now(),
      role: "user",
      text: customUserText || questionObj.question,
    };

    // 2. Determine follow-ups
    let followUpOptions = [];
    if (questionObj.related && questionObj.related.length > 0) {
      followUpOptions = questionObj.related.map((id) =>
        chatData.find((q) => q.id === id)
      ).filter(Boolean);
    } else {
      followUpOptions = chatData.slice(0, 2);
    }

    // 3. Add bot answer message
    const botMsg = {
      id: Date.now() + 1,
      role: "bot",
      text: questionObj.answer,
      options: followUpOptions,
      isAnswer: true,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  const handleCustomInputSubmit = (e) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const userInputText = inputValue.trim();

    // Fuzzy match against predefined questions
    const match = chatData.find(q =>
      q.question.toLowerCase().includes(userInputText.toLowerCase()) || 
      userInputText.toLowerCase().includes(q.question.toLowerCase())
    );

    if (match) {
      // If we find a partial match, use it to answer the user!
      handleSelectOption(match, userInputText);
    } else {
      // 1. Add user's custom typed message
      const userMsg = {
        id: Date.now(),
        role: "user",
        text: userInputText,
      };

      // 2. Add bot correction message
      const botMsg = {
        id: Date.now() + 1,
        role: "bot",
        text: "I'm sorry, I couldn't find an exact answer for that. Please select a question from the suggestions below.",
        options: defaultOptions,
      };
      setMessages((prev) => [...prev, userMsg, botMsg]);
    }

    setInputValue("");
  };

  const handleReset = () => {
    // 4. Clear all previous history, flush local storage, and reset to welcome message
    const initialMessage = [
      {
        id: Date.now(),
        role: "bot",
        text: `Hello, ${firstName}! How can I assist you today?`,
        options: defaultOptions,
      },
    ];
    setMessages(initialMessage);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(initialMessage));
  };

  const handleBackToMenu = () => {
    const userMsg = {
      id: Date.now(),
      role: "user",
      text: "Back to Main Menu",
    };

    const botMsg = {
      id: Date.now() + 1,
      role: "bot",
      text: "Here are the main options you can choose from:",
      options: defaultOptions,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-140px)] min-h-[420px] max-h-[800px] w-full max-w-4xl mx-auto rounded-2xl overflow-hidden shadow-xl bg-card border border-border">
      
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-primary to-blue-600 text-white flex items-center shadow-sm z-10">
        <div className="w-10 h-10 rounded-full bg-white flex flex-shrink-0 items-center justify-center mr-3 sm:mr-4 shadow-sm">
          <Bot size={22} className="text-primary" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold truncate">Carenova AI</h2>
          <p className="text-xs text-white/85 truncate">Always here to help you</p>
        </div>
        <button 
          onClick={handleReset}
          className="ml-auto flex items-center space-x-1 text-xs sm:text-sm bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full transition-colors shrink-0"
          title="Delete all history and restart chat"
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-5 bg-muted/30 custom-scrollbar">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex w-full ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {/* Bot Avatar */}
            {msg.role === "bot" && (
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-primary to-indigo-600 flex flex-shrink-0 items-center justify-center mr-2.5 sm:mr-3 mt-1 shadow-sm text-white">
                <Bot size={16} />
              </div>
            )}

            <div
              className={`max-w-[85%] sm:max-w-[75%] flex flex-col ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`px-4 sm:px-5 py-3 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-none"
                    : "bg-card border text-foreground rounded-tl-none border-border shadow-sm"
                }`}
              >
                {msg.text}
              </div>

              {/* Bot Options (Chips/Buttons) */}
              {msg.role === "bot" && msg.options && msg.options.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {msg.options.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleSelectOption(opt)}
                      className="text-xs sm:text-sm px-3.5 py-2 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground border border-primary/20 rounded-full transition-all duration-200 font-medium shadow-xs text-left"
                    >
                      {opt.question}
                    </button>
                  ))}
                  
                  {/* Provide 'Back to Main Menu' if it was an answer */}
                  {msg.isAnswer && (
                    <button
                      onClick={handleBackToMenu}
                      className="text-xs sm:text-sm px-3.5 py-2 bg-muted text-foreground hover:bg-muted/80 border border-border rounded-full transition-all duration-200 font-medium mt-1 w-full sm:w-auto text-center"
                    >
                      Back to Main Menu
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* User Avatar */}
            {msg.role === "user" && (
              <div className="w-8 h-8 rounded-full bg-primary/15 border border-primary/25 flex flex-shrink-0 items-center justify-center ml-2.5 sm:ml-3 mt-1 shadow-sm overflow-hidden text-primary font-bold text-[11px]">
                {user?.profileImage || user?.avatar ? (
                  <img src={user.profileImage || user.avatar} alt="User" className="w-full h-full object-cover" />
                ) : (
                  getInitials(user?.fullName)
                )}
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 sm:p-4 bg-card border-t border-border">
        <form
          onSubmit={handleCustomInputSubmit}
          className="flex items-center space-x-2 bg-muted/50 p-1.5 rounded-full border border-border focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all"
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Type a query or select an option above..."
            className="flex-1 min-w-0 bg-transparent px-3 sm:px-4 py-2 outline-none text-foreground placeholder:text-muted-foreground text-sm"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 shrink-0"
          >
            <Send size={18} className="translate-x-[-1px] translate-y-[1px]" />
          </button>
        </form>
        <p className="text-center text-[11px] text-muted-foreground mt-2.5 flex justify-center items-center gap-1">
          <Bot size={12} className="shrink-0" /> AI behaves as a navigator. You can type keywords or select predefined actions.
        </p>
      </div>

    </div>
  );
}
