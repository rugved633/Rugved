import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Hammer,
  Maximize2,
  Shield,
  Wallet,
  X,
} from 'lucide-react';
import { BuildingDef, syndicateBuildingRegistry } from '../game/buildings';
import { BuiltStructureSummary } from '../game/types';

interface BuildingConstructionComponentProps {
  bankBalance: number;
  builtBuildings: BuiltStructureSummary[];
  onConstructBuilding: (defId: string) => void;
  onClose?: () => void;
  embedded?: boolean;
}

export const BuildingConstructionComponent: React.FC<BuildingConstructionComponentProps> = ({
  bankBalance,
  builtBuildings,
  onConstructBuilding,
  onClose,
  embedded = false,
}) => {
  const definitions: BuildingDef[] = useMemo(() => syndicateBuildingRegistry.getAll(), []);
  const [selectedId, setSelectedId] = useState<string>(definitions[0]?.id ?? '');

  const selectedDef =
    syndicateBuildingRegistry.get(selectedId) ?? definitions[0] ?? undefined;
  const selectedCost = selectedDef?.cost.cash ?? 0;
  const selectedAffordable = selectedDef
    ? syndicateBuildingRegistry.canAfford(selectedDef.id, { cash: bankBalance })
    : false;
  const shortfall = Math.max(0, selectedCost - bankBalance);

  const handlePlaceSelected = () => {
    if (!selectedDef) return;
    if (!syndicateBuildingRegistry.canAfford(selectedDef.id, { cash: bankBalance })) return;
    onConstructBuilding(selectedDef.id);
    if (onClose) onClose();
  };

  const content = (
    <div className="space-y-4">
      {/* Bank Balance & Selected Blueprint Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/95 border border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30">
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Bank Balance Available
            </div>
            <div className="font-mono-nums text-base sm:text-lg font-extrabold text-emerald-400">
              ₹{bankBalance.toLocaleString()}
            </div>
          </div>
        </div>

        {selectedDef && (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs font-bold text-white">
                {selectedDef.label ?? selectedDef.id}
              </div>
              <div className="text-[11px] font-mono-nums text-slate-400">
                Cost ₹{selectedCost.toLocaleString()} · Build {selectedDef.buildTime}s ·{' '}
                {selectedDef.footprint.w}×{selectedDef.footprint.h}m
              </div>
            </div>
            <button
              type="button"
              disabled={!selectedAffordable}
              onClick={handlePlaceSelected}
              className={`px-4 py-2.5 rounded-lg font-bold text-xs uppercase tracking-wider transition ${
                selectedAffordable
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-lg'
                  : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
              }`}
            >
              {selectedAffordable
                ? 'Place Structure'
                : `Need ₹${shortfall.toLocaleString()}`}
            </button>
          </div>
        )}
      </div>

      {/* Pre-Defined Building Selection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {definitions.map((def) => {
          const isSelected = selectedDef?.id === def.id;
          const affordable = syndicateBuildingRegistry.canAfford(def.id, {
            cash: bankBalance,
          });
          const cashCost = def.cost.cash ?? 0;

          return (
            <div
              key={def.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedId(def.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedId(def.id);
                }
              }}
              className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 border-amber-400/80 shadow-[0_0_0_1px_rgba(251,191,36,0.35)]'
                  : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-sm ${
                        isSelected ? 'bg-amber-400' : 'bg-slate-600'
                      }`}
                    />
                    <span className="font-bold text-white text-sm">
                      {def.label ?? def.id}
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 uppercase font-bold">
                    {def.category ?? 'Structure'}
                  </span>
                </div>

                {def.description && (
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    {def.description}
                  </p>
                )}

                <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] font-mono-nums">
                  <div className="px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-200 flex items-center gap-1.5">
                    <Maximize2 className="w-3 h-3 text-sky-400 shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[9px] uppercase">Footprint</span>
                      {def.footprint.w}×{def.footprint.h}m
                    </div>
                  </div>
                  <div className="px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[9px] uppercase">Build Time</span>
                      {def.buildTime}s
                    </div>
                  </div>
                  <div className="px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-200 flex items-center gap-1.5">
                    <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[9px] uppercase">Max HP</span>
                      {def.maxHealth}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="text-xs font-mono-nums flex items-center gap-2">
                  <span
                    className={`font-bold flex items-center gap-1 ${
                      affordable ? 'text-amber-300' : 'text-rose-400'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />₹{cashCost.toLocaleString()}
                  </span>
                  {(def.incomePerTick ?? 0) > 0 && (
                    <span className="text-emerald-400 font-semibold">
                      +₹{def.incomePerTick}/tick
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!affordable}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(def.id);
                    onConstructBuilding(def.id);
                    if (onClose) onClose();
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                    affordable
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {affordable ? 'Construct' : 'Insufficient Funds'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Deployed City Structures Status */}
      {builtBuildings.length > 0 && (
        <div className="pt-3 border-t border-slate-800">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-amber-400" />
            Deployed City Structures ({builtBuildings.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {builtBuildings.map((b) => {
              const hpPct = Math.max(0, Math.min(100, (b.hp / Math.max(1, b.maxHealth)) * 100));
              const buildPct = Math.round(b.buildProgress * 100);
              return (
                <div
                  key={b.id}
                  className="px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">{b.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono-nums text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                        b.completed
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {b.completed && <CheckCircle2 className="w-3 h-3" />}
                      {b.completed ? 'OPERATIONAL' : `BUILDING ${buildPct}%`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-nums text-slate-400">
                    <span>
                      Integrity: {b.hp}/{b.maxHealth} HP
                    </span>
                    {!b.completed && <span>{buildPct}%</span>}
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        b.completed ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${b.completed ? hpPct : buildPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05080f]/85 p-3 sm:p-4">
      <div className="w-full max-w-4xl rounded-2xl bg-[#090e17] border border-amber-500/40 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#060a11] border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Hammer className="w-5 h-5 text-amber-400" />
            <div>
              <div className="font-display text-2xl text-white tracking-wider">
                SYNDICATE STRUCTURE CONSTRUCTOR
              </div>
              <div className="text-xs text-slate-400">
                Select a pre-defined blueprint &amp; validate against your bank balance
              </div>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              aria-label="Close construction menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="p-4 sm:p-5 max-h-[75vh] overflow-y-auto">{content}</div>
      </div>
    </div>
  );
};

export default BuildingConstructionComponent;
