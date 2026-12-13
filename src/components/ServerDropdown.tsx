import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Server } from 'lucide-react';
import { VIDEO_EMBED_SERVERS, type VideoServerSource } from '../utils/mediaServers';

interface ServerDropdownProps {
  selectedServerId: string;
  hasDirectMp4: boolean;
  onSelectServer: (server: VideoServerSource) => void;
}

interface MenuCoords {
  top: number;
  left: number;
  maxHeight: number;
}

export function ServerDropdown({
  selectedServerId,
  hasDirectMp4,
  onSelectServer,
}: ServerDropdownProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selected =
    VIDEO_EMBED_SERVERS.find((s) => s.id === selectedServerId) || VIDEO_EMBED_SERVERS[0];

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 276;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 8;

    const spaceBelow = vh - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;

    const availableHeight = openUpward
      ? Math.max(180, Math.min(360, spaceAbove - gap))
      : Math.max(180, Math.min(360, spaceBelow - gap));

    const left = Math.max(12, Math.min(rect.right - menuWidth, vw - menuWidth - 12));
    const top = openUpward
      ? Math.max(12, rect.top - gap - availableHeight)
      : Math.min(vh - 12 - availableHeight, rect.bottom + gap);

    setCoords({ top, left, maxHeight: availableHeight });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const menuEl =
    open && coords ? (
      <div
        ref={menuRef}
        role="listbox"
        aria-label="Video Stream Servers"
        style={{
          position: 'fixed',
          top: `${coords.top}px`,
          left: `${coords.left}px`,
          width: '276px',
          maxHeight: `${coords.maxHeight}px`,
          zIndex: 300,
        }}
        className="overflow-y-auto rounded-2xl border border-white/[0.16] bg-[#14151D]/98 p-1.5 shadow-[0_28px_72px_rgba(0,0,0,0.96)] backdrop-blur-2xl flex flex-col gap-0.5"
      >
        {VIDEO_EMBED_SERVERS.map((server) => {
          const isSelected = server.id === selected.id;
          const disabled = server.id === 'direct' && !hasDirectMp4;
          return (
            <button
              key={server.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={disabled}
              title={server.note}
              onClick={() => {
                onSelectServer(server);
                setOpen(false);
              }}
              className={`w-full rounded-xl px-3.5 py-2 text-left text-[13px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isSelected
                  ? 'bg-[#B7ADE8] text-[#111218] font-semibold'
                  : 'text-[#E7E6EC] hover:bg-[#2A2B34]'
              }`}
            >
              <span className="truncate">{server.label}</span>
              {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="lux-btn-ghost inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer"
      >
        <Server className="w-3.5 h-3.5 text-[#A79CE8]" />
        <span className="text-[#E9E7F2]">{selected.label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#84858D] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {menuEl && typeof document !== 'undefined' ? createPortal(menuEl, document.body) : menuEl}
    </div>
  );
}
