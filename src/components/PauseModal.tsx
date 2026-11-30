import React from 'react';
import { Download, IdCard, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  gameId: string | null;
  playerName: string | null;
  muted: boolean;
  onResume: () => void;
  onToggleMute: () => void;
  onSwitchGameId: () => void;
  onResetSave: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  gameId,
  playerName,
  muted,
  onResume,
  onToggleMute,
  onSwitchGameId,
  onResetSave,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070d]/85 p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0d1320] border border-slate-700 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-4xl text-amber-400 tracking-wider">GAME PAUSED</h2>
            <p className="text-xs text-slate-400 mt-1">Bharat Vice: Rugved &amp; Vinod</p>
          </div>
          {gameId && (
            <div className="text-right">
              <div className="text-xs font-bold text-white">{playerName}</div>
              <div className="text-[11px] font-mono-nums font-bold text-amber-300">{gameId}</div>
            </div>
          )}
        </div>

        <div className="mt-5 p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 space-y-1.5 font-mono-nums">
          <div><strong className="text-white">WASD / Arrows:</strong> Move / Drive / Fly / Ride</div>
          <div><strong className="text-white">Mouse Left:</strong> Shoot · <strong className="text-white">Right Drag:</strong> Orbit Camera</div>
          <div><strong className="text-white">Space / C:</strong> Jump / Helicopter &amp; Sub Altitude</div>
          <div><strong className="text-white">F / E:</strong> Enter/Exit Vehicle or Interact with Marker</div>
          <div><strong className="text-white">1–4:</strong> Weapons · <strong className="text-white">Tab:</strong> Switch Rugved/Vinod</div>
          <div><strong className="text-white">P:</strong> Phone · <strong className="text-white">L:</strong> Laptop · <strong className="text-white">J:</strong> Daily Ops · <strong className="text-white">K:</strong> Build · <strong className="text-white">M:</strong> Atlas</div>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume City
          </button>
          <button
            onClick={onSwitchGameId}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <IdCard className="w-4 h-4" />
            Switch / Create New Game ID
          </button>
          <a
            href="/api/download-zip"
            download="bharat-vice-game.zip"
            className="w-full py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            Download Game (.zip)
          </a>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onToggleMute}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              {muted ? 'Unmute Audio' : 'Mute Audio'}
            </button>
            <button
              onClick={() => {
                onResetSave();
                onResume();
              }}
              className="py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
