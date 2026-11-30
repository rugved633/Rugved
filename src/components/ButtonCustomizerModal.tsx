import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Move,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import {
  ALL_CONTROL_IDS,
  BUTTON_META,
  ButtonLayoutConfig,
  cloneButtonLayout,
  ControlButtonId,
  createDefaultButtonLayout,
  createPresetLayout,
} from '../game/buttonLayout';

interface ButtonCustomizerModalProps {
  layout: ButtonLayoutConfig;
  rotatedLandscape?: boolean;
  onSave: (nextLayout: ButtonLayoutConfig) => void;
  onClose: () => void;
}

interface AnchorPos {
  zone: 'bl' | 'br' | 'bc';
  leftPct: number;
  topPct: number;
  wPx: number;
  hPx: number;
  round?: boolean;
}

const PREVIEW_ANCHORS: Record<ControlButtonId, AnchorPos> = {
  // Left corner cluster
  sprint: { zone: 'bl', leftPct: 8, topPct: 54, wPx: 50, hPx: 28 },
  cam: { zone: 'bl', leftPct: 19, topPct: 54, wPx: 48, hPx: 28 },
  horn: { zone: 'bl', leftPct: 30, topPct: 54, wPx: 50, hPx: 28 },
  joystick: { zone: 'bl', leftPct: 14, topPct: 76, wPx: 82, hPx: 82, round: true },

  // Right corner utility & combat cluster
  interact: { zone: 'br', leftPct: 62, topPct: 46, wPx: 48, hPx: 26 },
  reload: { zone: 'br', leftPct: 73, topPct: 46, wPx: 46, hPx: 26 },
  gang: { zone: 'br', leftPct: 84, topPct: 46, wPx: 48, hPx: 26 },
  gate: { zone: 'br', leftPct: 94, topPct: 46, wPx: 46, hPx: 26 },
  lift: { zone: 'br', leftPct: 60, topPct: 62, wPx: 50, hPx: 26 },
  weapon: { zone: 'br', leftPct: 71, topPct: 62, wPx: 50, hPx: 28 },
  car: { zone: 'br', leftPct: 71, topPct: 80, wPx: 50, hPx: 30 },
  aim: { zone: 'br', leftPct: 82, topPct: 62, wPx: 48, hPx: 28 },
  jump: { zone: 'br', leftPct: 82, topPct: 80, wPx: 48, hPx: 38 },
  fire: { zone: 'br', leftPct: 94, topPct: 75, wPx: 56, hPx: 56 },

  // Bottom center quick bar
  hud_phone: { zone: 'bc', leftPct: 37, topPct: 90, wPx: 46, hPx: 24 },
  hud_map: { zone: 'bc', leftPct: 45, topPct: 90, wPx: 42, hPx: 24 },
  hud_song: { zone: 'bc', leftPct: 53, topPct: 90, wPx: 44, hPx: 24 },
  hud_tools: { zone: 'bc', leftPct: 61, topPct: 90, wPx: 46, hPx: 24 },
};

export const ButtonCustomizerModal: React.FC<ButtonCustomizerModalProps> = ({
  layout,
  rotatedLandscape = false,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<ButtonLayoutConfig>(() => cloneButtonLayout(layout));
  const [selectedId, setSelectedId] = useState<ControlButtonId>('fire');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'combat' | 'movement' | 'vehicle' | 'hud'>('all');

  const dragRef = useRef<{
    id: ControlButtonId;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const selectedMeta = BUTTON_META.find((m) => m.id === selectedId) ?? BUTTON_META[0];
  const selectedCfg = draft.buttons[selectedId];

  const updateSelected = (patch: Partial<typeof selectedCfg>) => {
    setDraft((prev) => ({
      ...prev,
      buttons: {
        ...prev.buttons,
        [selectedId]: {
          ...prev.buttons[selectedId],
          ...patch,
        },
      },
    }));
  };

  const nudgeSelected = (dx: number, dy: number) => {
    updateSelected({
      x: Math.max(-220, Math.min(220, selectedCfg.x + dx)),
      y: Math.max(-220, Math.min(220, selectedCfg.y + dy)),
    });
  };

  const resetSelected = () => {
    updateSelected({ x: 0, y: 0, scale: 1, opacity: 1, visible: true });
  };

  const resetAll = () => {
    setDraft(createDefaultButtonLayout());
  };

  const getEffectiveLeftPct = (id: ControlButtonId) => {
    const base = PREVIEW_ANCHORS[id];
    if (draft.handedness === 'left' && base.zone !== 'bc') {
      return 100 - base.leftPct;
    }
    return base.leftPct;
  };

  const handlePreviewPointerDown = (
    id: ControlButtonId,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation();
    setSelectedId(id);
    e.currentTarget.setPointerCapture(e.pointerId);
    const cur = draft.buttons[id];
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: cur.x,
      origY: cur.y,
    };
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const rawDx = e.clientX - d.startClientX;
    const rawDy = e.clientY - d.startClientY;
    const dx = rotatedLandscape ? rawDy : rawDx;
    const dy = rotatedLandscape ? -rawDx : rawDy;

    const nextX = Math.max(-220, Math.min(220, Math.round(d.origX + dx)));
    const nextY = Math.max(-220, Math.min(220, Math.round(d.origY + dy)));

    setDraft((prev) => ({
      ...prev,
      buttons: {
        ...prev.buttons,
        [d.id]: {
          ...prev.buttons[d.id],
          x: nextX,
          y: nextY,
        },
      },
    }));
  };

  const handlePreviewPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const filteredMeta = BUTTON_META.filter((m) =>
    categoryFilter === 'all' ? true : m.category === categoryFilter,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070e]/92 p-2 sm:p-4 select-none">
      <div className="w-full max-w-6xl max-h-[95vh] rounded-2xl bg-[#0b111d] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="px-4 py-3 border-b border-slate-800 bg-[#080c15] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl sm:text-3xl tracking-wider text-white leading-none">
                CUSTOMIZE ALL BUTTONS
              </h2>
              <p className="text-[11px] text-slate-400">
                Drag any button on the layout stage, resize, change opacity, or swap Left/Right hands
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetAll}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              Reset All
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(cloneButtonLayout(draft));
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <Check className="w-4 h-4" />
              Save Layout
            </button>
          </div>
        </div>

        {/* Main Workspace Split: Left Interactive Stage Preview + Right Precision Inspector */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Left: Interactive Drag-and-Drop Stage */}
          <div className="flex-1 p-3 sm:p-4 flex flex-col gap-2.5 min-w-0 bg-[#060a12]">
            {/* Presets & Handedness Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                  Presets:
                </span>
                {(
                  [
                    { id: 'default', label: 'Default' },
                    { id: 'left_handed', label: 'Left-Hand Mirror' },
                    { id: 'claw_pro', label: 'Claw Pro' },
                    { id: 'minimal', label: 'Minimal' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraft(createPresetLayout(preset.id))}
                    className="px-2.5 py-1 rounded-md bg-slate-800/90 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    handedness: prev.handedness === 'right' ? 'left' : 'right',
                  }))
                }
                className={`px-3 py-1 rounded-md border text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  draft.handedness === 'left'
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : 'bg-slate-800 text-sky-300 border-sky-500/40'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                {draft.handedness === 'left' ? 'Left-Handed Active' : 'Right-Handed Default'}
              </button>
            </div>

            {/* Simulated Widescreen Game Canvas Stage */}
            <div className="relative w-full aspect-[16/9] min-h-[220px] max-h-[52vh] rounded-xl border-2 border-slate-700/90 bg-gradient-to-b from-[#0f1d32] via-[#0b1526] to-[#08101c] overflow-hidden shadow-inner">
              {/* Subtle reference grid */}
              <div
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)',
                  backgroundSize: '32px 32px',
                }}
              />
              {/* Simulated Minimap & Status Corners (non-interactive spatial reference) */}
              <div className="absolute top-2.5 left-2.5 w-16 h-16 rounded-lg bg-slate-900/75 border border-slate-700/80 flex items-center justify-center text-[9px] font-bold text-slate-400 pointer-events-none">
                RADAR MAP
              </div>
              <div className="absolute top-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-slate-900/75 border border-slate-700/80 text-[9px] font-bold text-slate-400 pointer-events-none">
                HP · CASH · AMMO
              </div>
              <div className="absolute inset-x-0 top-2.5 text-center pointer-events-none">
                <span className="px-2.5 py-1 rounded bg-slate-950/70 border border-slate-800 text-[10px] text-slate-300 font-semibold">
                  Drag any button below to reposition · Tap to adjust size &amp; visibility
                </span>
              </div>

              {/* Draggable Buttons */}
              {ALL_CONTROL_IDS.map((id) => {
                const meta = BUTTON_META.find((m) => m.id === id)!;
                const cfg = draft.buttons[id];
                const anchor = PREVIEW_ANCHORS[id];
                const leftPct = getEffectiveLeftPct(id);
                const isSel = selectedId === id;

                return (
                  <button
                    key={id}
                    type="button"
                    onPointerDown={(e) => handlePreviewPointerDown(id, e)}
                    onPointerMove={handlePreviewPointerMove}
                    onPointerUp={handlePreviewPointerUp}
                    onPointerCancel={handlePreviewPointerUp}
                    style={{
                      left: `${leftPct}%`,
                      top: `${anchor.topPct}%`,
                      width: `${anchor.wPx}px`,
                      height: `${anchor.hPx}px`,
                      transform: `translate(-50%, -50%) translate3d(${cfg.x * 0.42}px, ${cfg.y * 0.42}px, 0) scale(${cfg.scale})`,
                      opacity: cfg.visible ? cfg.opacity : 0.25,
                      borderColor: isSel ? '#fbbf24' : meta.accent,
                      touchAction: 'none',
                    }}
                    className={`absolute flex flex-col items-center justify-center border-2 text-[9px] font-extrabold tracking-tight text-white shadow-lg cursor-grab active:cursor-grabbing transition-shadow ${
                      anchor.round ? 'rounded-full bg-slate-900/90' : 'rounded-xl bg-slate-900/92'
                    } ${isSel ? 'ring-2 ring-amber-400 z-20' : 'z-10'} ${
                      !cfg.visible ? 'border-dashed grayscale' : ''
                    }`}
                  >
                    <span className="truncate max-w-full px-0.5">{meta.shortLabel}</span>
                    {!cfg.visible && (
                      <span className="text-[7px] text-rose-300 uppercase">HIDDEN</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Button Picker & Precision Sliders */}
          <div className="w-full lg:w-[360px] border-t lg:border-t-0 lg:border-l border-slate-800 p-4 flex flex-col gap-3 overflow-y-auto bg-[#0b111d]">
            {/* Category filter */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Select Control ({BUTTON_META.length})
                </span>
                <div className="flex gap-1">
                  {(['all', 'combat', 'movement', 'vehicle', 'hud'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {filteredMeta.map((m) => {
                  const cfg = draft.buttons[m.id];
                  const active = selectedId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedId(m.id)}
                      className={`px-2 py-1.5 rounded-lg border text-[10px] font-extrabold flex items-center justify-between gap-1 cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : cfg.visible
                            ? 'bg-slate-900 text-slate-200 border-slate-700 hover:border-slate-500'
                            : 'bg-slate-950 text-slate-500 border-slate-800 line-through'
                      }`}
                    >
                      <span className="truncate">{m.shortLabel}</span>
                      {!cfg.visible && <EyeOff className="w-3 h-3 shrink-0 text-rose-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Button Inspector */}
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-white">{selectedMeta.label}</div>
                  <div className="text-[10px] font-mono-nums text-slate-400">
                    Offset: X {selectedCfg.x}px · Y {selectedCfg.y}px
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetSelected}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 cursor-pointer"
                >
                  Reset Btn
                </button>
              </div>

              {/* Show / Hide Toggle */}
              <button
                type="button"
                onClick={() => updateSelected({ visible: !selectedCfg.visible })}
                className={`w-full py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  selectedCfg.visible
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                }`}
              >
                {selectedCfg.visible ? (
                  <>
                    <Eye className="w-4 h-4" />
                    Visible On Screen (Tap to Hide)
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4" />
                    Hidden On Screen (Tap to Show)
                  </>
                )}
              </button>

              {/* Size / Scale Slider */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-slate-300">Button Size</span>
                  <span className="font-mono-nums font-bold text-amber-400">
                    {Math.round(selectedCfg.scale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.55}
                  step={0.05}
                  value={selectedCfg.scale}
                  onChange={(e) => updateSelected({ scale: Number(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              {/* Opacity Slider */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-slate-300">Opacity</span>
                  <span className="font-mono-nums font-bold text-sky-400">
                    {Math.round(selectedCfg.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={selectedCfg.opacity}
                  onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              {/* Precision 4-Way Nudge Pad */}
              <div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                  <span className="flex items-center gap-1 font-bold uppercase tracking-wider">
                    <Move className="w-3 h-3 text-amber-400" />
                    Fine Position Nudge (±8px)
                  </span>
                  <button
                    type="button"
                    onClick={() => updateSelected({ x: 0, y: 0 })}
                    className="text-sky-400 hover:text-sky-300 font-bold cursor-pointer"
                  >
                    Center (0,0)
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 max-w-[168px] mx-auto">
                  <div />
                  <button
                    type="button"
                    onClick={() => nudgeSelected(0, -8)}
                    className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Nudge Up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => nudgeSelected(-8, 0)}
                    className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Nudge Left"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelected(0, 8)}
                    className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Nudge Down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelected(8, 0)}
                    className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Nudge Right"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
