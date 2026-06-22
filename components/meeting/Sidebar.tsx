'use client';
import { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../../types';

interface SidebarProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  userName: string;
}

export default function Sidebar({ messages, onSend, userName }: SidebarProps) {
  const [text, setText]     = useState('');
  const bottomRef           = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
  };

  const fmt = (d: Date) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
        {messages.length === 0 && (
          <p className="text-center text-[#3D4460] text-sm py-6">No messages yet — say something!</p>
        )}
        {messages.map(msg => {
          const isMe = msg.sender === userName;
          return (
            <div key={msg.id} className={`flex items-end gap-2 fade-in ${isMe ? 'flex-row-reverse' : ''}`}>
              {!isMe && (
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold text-[#00D4AA] flex-shrink-0"
                  style={{ background: 'rgba(0,212,170,0.15)', border: '1px solid rgba(0,212,170,0.3)' }}>
                  {msg.sender.split(' ').map(n => n[0]).join('').slice(0,2)}
                </div>
              )}
              <div className={`flex flex-col gap-0.5 max-w-[80%] ${isMe ? 'items-end' : ''}`}>
                {!isMe && <span className="text-[11px] font-semibold text-[#00D4AA] pl-0.5">{msg.sender}</span>}
                <p className={`px-3 py-2 rounded-xl text-[13px] leading-relaxed ${
                  isMe
                    ? 'text-[#E8ECF4] rounded-br-sm'
                    : 'text-[#E8ECF4] rounded-bl-sm'
                }`}
                  style={{
                    background: isMe ? 'rgba(0,212,170,0.15)' : 'rgba(255,255,255,0.04)',
                    border: isMe ? '1px solid rgba(0,212,170,0.3)' : '1px solid rgba(255,255,255,0.08)',
                  }}>
                  {msg.text}
                </p>
                <span className="text-[10px] text-[#3D4460] px-1">{fmt(msg.time)}</span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 p-3 border-t border-white/[0.08]">
        <input
          className="input-field flex-1 rounded-full text-[13px] py-2"
          placeholder="Type a message..."
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
        />
        <button
          onClick={handleSend}
          disabled={!text.trim()}
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-40"
          style={{ background: '#00D4AA', color: '#0A0E1A' }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M14 8H2M14 8l-5-5M14 8l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </div>
    </div>
  );
}