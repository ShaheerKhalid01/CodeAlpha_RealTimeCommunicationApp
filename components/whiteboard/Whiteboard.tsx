'use client';
import { useRef, useEffect, useState, useCallback } from 'react';

import { Socket } from 'socket.io-client';

type Tool = 'pen' | 'eraser' | 'line' | 'rect' | 'circle' | 'text';

const TOOLS: Tool[] = ['pen','eraser','line','rect','circle','text'];
const COLORS = ['#00D4AA','#FFFFFF','#FF4757','#FFD32A','#5352ED','#FF6B9D','#2ECC71','#F39C12'];
const SIZES  = [2, 4, 8, 14];

const TOOL_ICONS: Record<Tool, string> = {
  pen:'✏️', eraser:'⬜', line:'╱', rect:'▭', circle:'○', text:'T'
};

interface WhiteboardProps {
  socket?: Socket | null;
  roomId?: string;
}

export default function Whiteboard({ socket, roomId }: WhiteboardProps) {
  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const overlayRef  = useRef<HTMLCanvasElement>(null);
  const [tool, setTool]   = useState<Tool>('pen');
  const [color, setColor] = useState('#00D4AA');
  const [size, setSize]   = useState(4);
  const [isDrawing, setIsDrawing] = useState(false);
  const [history, setHistory]     = useState<string[]>([]);
  const [histIdx, setHistIdx]     = useState(-1);
  const startPos  = useRef<{x:number;y:number} | null>(null);
  const lastPos   = useRef<{x:number;y:number} | null>(null);
  const snapRef   = useRef<string | null>(null);

  const getCtx = () => canvasRef.current?.getContext('2d');

  useEffect(() => {
    if (!socket) return;
    
    const handleDraw = (data: any) => {
      const ctx = getCtx(); if (!ctx) return;
      ctx.strokeStyle = data.tool === 'eraser' ? '#0A0E1A' : data.color;
      ctx.fillStyle   = data.color;
      ctx.lineWidth   = data.tool === 'eraser' ? data.size * 3 : data.size;
      ctx.lineCap     = 'round';
      ctx.lineJoin    = 'round';
      
      if (data.type === 'stroke') {
        ctx.beginPath();
        ctx.moveTo(data.start.x, data.start.y);
        ctx.lineTo(data.end.x, data.end.y);
        ctx.stroke();
      } else if (data.type === 'shape') {
        const {x:sx, y:sy} = data.start;
        const {x:ex, y:ey} = data.end;
        if (data.tool === 'line')   { ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(ex,ey); ctx.stroke(); }
        if (data.tool === 'rect')   { ctx.strokeRect(sx, sy, ex-sx, ey-sy); }
        if (data.tool === 'circle') { const r=Math.sqrt((ex-sx)**2+(ey-sy)**2); ctx.beginPath(); ctx.arc(sx,sy,r,0,Math.PI*2); ctx.stroke(); }
      } else if (data.type === 'text') {
        ctx.font = `${data.size*4}px Inter,sans-serif`;
        ctx.fillText(data.text, data.pos.x, data.pos.y);
      } else if (data.type === 'image') {
        const img = new Image(); img.src = data.src;
        img.onload = () => { ctx.clearRect(0,0,canvasRef.current!.width,canvasRef.current!.height); ctx.drawImage(img,0,0); };
      }
    };
    
    const handleClear = () => {
      getCtx()?.clearRect(0,0,canvasRef.current!.width,canvasRef.current!.height);
      setHistory([]); setHistIdx(-1);
    };

    socket.on('whiteboard-draw', handleDraw);
    socket.on('whiteboard-clear', handleClear);
    
    return () => {
      socket.off('whiteboard-draw', handleDraw);
      socket.off('whiteboard-clear', handleClear);
    };
  }, [socket]);

  useEffect(() => {
    const resize = () => {
      const canvas  = canvasRef.current;
      const overlay = overlayRef.current;
      if (!canvas || !overlay) return;
      const w = canvas.parentElement!.clientWidth;
      const h = canvas.parentElement!.clientHeight;
      canvas.width = w;  canvas.height = h;
      overlay.width = w; overlay.height = h;
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvasRef.current?.parentElement) ro.observe(canvasRef.current.parentElement);
    return () => ro.disconnect();
  }, []);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const rect  = canvasRef.current!.getBoundingClientRect();
    const touch = (e as React.TouchEvent).touches?.[0];
    return {
      x: (touch?.clientX ?? (e as React.MouseEvent).clientX) - rect.left,
      y: (touch?.clientY ?? (e as React.MouseEvent).clientY) - rect.top,
    };
  };

  const setup = (ctx: CanvasRenderingContext2D) => {
    ctx.strokeStyle = tool === 'eraser' ? '#0A0E1A' : color;
    ctx.fillStyle   = color;
    ctx.lineWidth   = tool === 'eraser' ? size * 3 : size;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
  };

  const onDown = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const pos = getPos(e);
    startPos.current = pos;
    lastPos.current = pos;
    setIsDrawing(true);
    const ctx = getCtx(); if (!ctx) return;
    setup(ctx);
    snapRef.current = canvasRef.current!.toDataURL();
    if (tool === 'pen' || tool === 'eraser') { ctx.beginPath(); ctx.moveTo(pos.x, pos.y); }
    if (tool === 'text') {
      const t = prompt('Enter text:');
      if (t) { 
        ctx.font = `${size*4}px Inter,sans-serif`; ctx.fillStyle = color; ctx.fillText(t, pos.x, pos.y); 
        if (socket && roomId) socket.emit('whiteboard-draw', { roomId, data: { type: 'text', tool: 'text', color, size, pos, text: t } });
      }
      setIsDrawing(false);
    }
  }, [tool, color, size, socket, roomId]);

  const onMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !startPos.current || !lastPos.current) return;
    e.preventDefault();
    const pos = getPos(e);
    const ctx = getCtx(); if (!ctx) return;
    setup(ctx);
    if (tool === 'pen' || tool === 'eraser') { 
      ctx.beginPath(); ctx.moveTo(lastPos.current.x, lastPos.current.y); ctx.lineTo(pos.x, pos.y); ctx.stroke(); 
      if (socket && roomId) socket.emit('whiteboard-draw', { roomId, data: { type: 'stroke', tool, color, size, start: lastPos.current, end: pos } });
      lastPos.current = pos;
    }
  }, [isDrawing, tool, color, size, socket, roomId]);

  const onUp = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !startPos.current) return;
    const pos = getPos(e);
    const ctx = getCtx(); if (!ctx) return;
    setup(ctx);
    const { x:sx, y:sy } = startPos.current;
    
    let isShape = false;
    if (tool === 'line')   { ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(pos.x,pos.y); ctx.stroke(); isShape = true; }
    if (tool === 'rect')   { ctx.strokeRect(sx, sy, pos.x-sx, pos.y-sy); isShape = true; }
    if (tool === 'circle') { const r=Math.sqrt((pos.x-sx)**2+(pos.y-sy)**2); ctx.beginPath(); ctx.arc(sx,sy,r,0,Math.PI*2); ctx.stroke(); isShape = true; }
    
    if (isShape && socket && roomId) {
      socket.emit('whiteboard-draw', { roomId, data: { type: 'shape', tool, color, size, start: startPos.current, end: pos } });
    }

    setIsDrawing(false);
    startPos.current = null;
    lastPos.current = null;
    const snap = canvasRef.current!.toDataURL();
    setHistory(prev => [...prev.slice(0, histIdx+1), snap]);
    setHistIdx(prev => prev+1);
  }, [isDrawing, tool, color, size, histIdx, socket, roomId]);

  const undo = () => {
    const ctx = getCtx(); if (!ctx) return;
    if (histIdx <= 0) { 
      ctx.clearRect(0,0,canvasRef.current!.width,canvasRef.current!.height); 
      setHistIdx(-1); 
      if (socket && roomId) socket.emit('whiteboard-clear', { roomId });
      return; 
    }
    const idx = histIdx-1; setHistIdx(idx);
    const img = new Image(); img.src = history[idx];
    img.onload = () => { 
      ctx.clearRect(0,0,canvasRef.current!.width,canvasRef.current!.height); 
      ctx.drawImage(img,0,0); 
      if (socket && roomId) socket.emit('whiteboard-draw', { roomId, data: { type: 'image', src: history[idx] } });
    };
  };

  const clear = () => { 
    getCtx()?.clearRect(0,0,canvasRef.current!.width,canvasRef.current!.height); 
    setHistory([]); 
    setHistIdx(-1); 
    if (socket && roomId) socket.emit('whiteboard-clear', { roomId });
  };

  const download = () => { const a=document.createElement('a'); a.download='whiteboard.png'; a.href=canvasRef.current!.toDataURL(); a.click(); };

  return (
    <div className="flex flex-col h-full bg-[#0A0E1A]">
      {/* Toolbar */}
      <div className="flex items-center flex-wrap gap-1.5 px-2.5 py-2 border-b border-white/[0.08] bg-[#141928]">

        {/* Tools */}
        <div className="flex gap-1">
          {TOOLS.map(t => (
            <button key={t} title={t} onClick={() => setTool(t)}
              className={`w-7 h-7 rounded flex items-center justify-center text-xs transition-all border ${
                tool===t
                  ? 'bg-[#00D4AA]/15 text-[#00D4AA] border-[#00D4AA]/30'
                  : 'bg-transparent text-[#6B7591] border-transparent hover:border-white/[0.08] hover:text-[#E8ECF4]'
              }`}>
              {TOOL_ICONS[t]}
            </button>
          ))}
        </div>

        <div className="w-px h-5 bg-white/[0.08]" />

        {/* Colors */}
        <div className="flex gap-1">
          {COLORS.map(c => (
            <button key={c} onClick={() => setColor(c)}
              className={`w-5 h-5 rounded-full transition-transform hover:scale-110 ${color===c ? 'ring-2 ring-white ring-offset-1 ring-offset-[#141928]' : ''}`}
              style={{ background: c }} />
          ))}
        </div>

        <div className="w-px h-5 bg-white/[0.08]" />

        {/* Sizes */}
        <div className="flex items-center gap-1">
          {SIZES.map(s => (
            <button key={s} onClick={() => setSize(s)}
              className={`w-7 h-7 rounded flex items-center justify-center border transition-all ${
                size===s ? 'border-[#00D4AA]/30 bg-[#00D4AA]/10' : 'border-transparent'
              }`}>
              <div className="rounded-full" style={{ width:Math.min(s*1.5,20), height:Math.min(s*1.5,20), background:color }}/>
            </button>
          ))}
        </div>

        <div className="w-px h-5 bg-white/[0.08]" />

        {/* Actions */}
        <div className="flex gap-1">
          {[{icon:'↩',fn:undo,title:'Undo'},{icon:'✕',fn:clear,title:'Clear'},{icon:'↓',fn:download,title:'Download'}].map(({icon,fn,title}) => (
            <button key={title} onClick={fn} title={title}
              className="w-7 h-7 rounded flex items-center justify-center text-xs text-[#6B7591] hover:text-[#E8ECF4] hover:bg-white/[0.06] transition-all">
              {icon}
            </button>
          ))}
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0"
          style={{ cursor: tool==='eraser' ? 'cell' : tool==='text' ? 'text' : 'crosshair' }}
          onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}
          onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={onUp} />
        <canvas ref={overlayRef} className="absolute inset-0 pointer-events-none" />
      </div>
    </div>
  );
}