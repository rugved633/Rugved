import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Crosshair,
  Hammer,
  Terminal,
  Trophy,
  X,
} from 'lucide-react';
import { DailyMissionCategory, GameHudState } from '../game/types';
import { BUSINESSES, HEISTS } from '../game/worldData';
import { BuildingConstructionComponent } from './BuildingConstructionComponent';

export type LaptopTab = 'heists' | 'empire' | 'buildings' | 'daily';

interface LaptopModalProps {
  hud: GameHudState;
  initialTab?: LaptopTab;
  onTabChange?: (tab: LaptopTab) => void;
  onClose: () => void;
  onStartHeist: (id: string) => void;
  onBuyBusiness: (id: string) => void;
  onConstructBuilding: (id: string) => void;
}

const DAILY_CATEGORY_BADGE: Record<DailyMissionCategory, string> = {
  hijack_luxury: 'GRAND THEFT',
  escape_pursuit: 'EVASION',
  neutralize_rivals: 'TURF COMBAT',
  complete_race: 'STREET RACE',
  taxi_fares: 'CAB HUSTLE',
  meet_citizens: 'STREET INTEL',
};

export const LaptopModal: React.FC<LaptopModalProps> = ({
  hud,
  initialTab = 'heists',
  onTabChange,
  onClose,
  onStartHeist,
  onBuyBusiness,
  onConstructBuilding,
}) => {
  const [tab, setTab] = useState<LaptopTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const handleSelectTab = (next: LaptopTab) => {
    setTab(next);
    onTabChange?.(next);
  };

  const dailyList = hud.dailyMissions.missions;
  const dailyDoneCount = dailyList.filter((m) => m.completed).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05080f]/85 p-4">
      <div className="w-full max-w-4xl rounded-2xl bg-[#090e17] border border-sky-500/40 shadow-2xl overflow-hidden">
        {/* Laptop Header */}
        <div className="px-6 py-4 bg-[#060a11] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Terminal className="w-5 h-5 text-sky-400" />
            <div>
              <div className="font-display text-2xl text-white tracking-wider">
                KABIR &quot;ZERO-DAY&quot; SYNDICATE TERMINAL
              </div>
              <div className="text-xs text-slate-400">
                Dark-Net Heist Operations, 24h Daily Contracts &amp; Business Empire
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-mono-nums text-sm font-bold text-emerald-400">
              ₹{hud.cash.toLocaleString()}
            </span>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex flex-wrap border-b border-slate-800 bg-[#0b111d]">
          <button
            onClick={() => handleSelectTab('heists')}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer ${
              tab === 'heists'
                ? 'text-sky-400 border-b-2 border-sky-400 bg-slate-900/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            Heist Contracts ({HEISTS.length})
          </button>
          <button
            onClick={() => handleSelectTab('daily')}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer ${
              tab === 'daily'
                ? 'text-cyan-300 border-b-2 border-cyan-400 bg-slate-900/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            Daily Ops ({dailyDoneCount}/{dailyList.length})
          </button>
          <button
            onClick={() => handleSelectTab('empire')}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer ${
              tab === 'empire'
                ? 'text-emerald-400 border-b-2 border-emerald-400 bg-slate-900/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            Business Empire ({hud.ownedBusinesses.length}/{BUSINESSES.length})
          </button>
          <button
            onClick={() => handleSelectTab('buildings')}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer ${
              tab === 'buildings'
                ? 'text-amber-400 border-b-2 border-amber-400 bg-slate-900/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Hammer className="w-4 h-4" />
            Build Structures ({hud.builtBuildings.length})
          </button>
        </div>

        <div className="p-5 max-h-[460px] overflow-y-auto">
          {tab === 'heists' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {HEISTS.map((h) => {
                const done = hud.completedHeists.includes(h.id);
                return (
                  <div
                    key={h.id}
                    className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-sm">{h.title}</span>
                        {done && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      </div>
                      <div className="text-xs text-amber-400 font-semibold mt-0.5">
                        Target: {h.target} · Loot: {h.loot}
                      </div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">{h.briefing}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-800">
                      <span className="font-mono-nums text-sm font-bold text-emerald-400">
                        Payout: ₹{h.reward.toLocaleString()}
                      </span>
                      <button
                        onClick={() => {
                          onStartHeist(h.id);
                          onClose();
                        }}
                        className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Launch Heist
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : tab === 'daily' ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                    24-Hour Syndicate Contracts · Cycle #{hud.dailyMissions.cycleNumber}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Complete live open-world objectives to earn instant currency and gang loyalty XP bonuses.
                    {hud.pendingLoyaltyXp > 0 && (
                      <span className="ml-1.5 text-amber-300 font-semibold font-mono-nums">
                        ({hud.pendingLoyaltyXp} Loyalty XP banked for next recruit)
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono-nums font-bold text-amber-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Resets in {hud.dailyTimeRemainingLabel}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {dailyList.map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.goal)) * 100));
                  return (
                    <div
                      key={m.id}
                      className={`p-4 rounded-xl border flex flex-col justify-between ${
                        m.completed
                          ? 'bg-emerald-950/25 border-emerald-500/50'
                          : 'bg-slate-900/90 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-cyan-300">
                            {DAILY_CATEGORY_BADGE[m.category]}
                          </span>
                          {m.completed ? (
                            <span className="inline-flex items-center gap-1 font-extrabold text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              CLAIMED
                            </span>
                          ) : (
                            <span className="font-mono-nums font-bold text-slate-400">
                              {m.progress}/{m.goal}
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-white text-sm mt-2">{m.title}</div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{m.description}</p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
                        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              m.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono-nums text-slate-400">
                            {m.progress}/{m.goal}
                          </span>
                          <span className="font-mono-nums text-xs font-extrabold text-emerald-400">
                            +₹{m.rewardCash.toLocaleString()} · <span className="text-amber-300">+{m.rewardLoyaltyXp} XP</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  hud.dailyMissions.sweepBonusAwarded
                    ? 'bg-emerald-950/35 border-emerald-400/60'
                    : 'bg-amber-950/25 border-amber-500/40'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Trophy
                    className={`w-5 h-5 shrink-0 ${
                      hud.dailyMissions.sweepBonusAwarded ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-extrabold text-white uppercase tracking-wider">
                      24h All-3 Sweep Bonus ({dailyDoneCount}/{dailyList.length})
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Finish all 3 daily contracts before reset to claim the extra currency and loyalty sweep payout.
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-nums text-sm font-extrabold text-amber-300">
                    +₹{hud.dailyMissions.sweepBonusCash.toLocaleString()} · +{hud.dailyMissions.sweepBonusLoyaltyXp} XP
                  </div>
                  <div
                    className={`text-[10px] font-extrabold uppercase ${
                      hud.dailyMissions.sweepBonusAwarded ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {hud.dailyMissions.sweepBonusAwarded ? 'AWARDED' : 'LOCKED'}
                  </div>
                </div>
              </div>
            </div>
          ) : tab === 'empire' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {BUSINESSES.map((b) => {
                const owned = hud.ownedBusinesses.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between ${
                      owned
                        ? 'bg-emerald-950/25 border-emerald-500/40'
                        : 'bg-slate-900/90 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-sm">{b.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          {b.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5">{b.description}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-800">
                      <span className="font-mono-nums text-xs text-emerald-300 font-bold">
                        Income: +₹{b.incomePerTick}/tick
                      </span>
                      {owned ? (
                        <span className="text-xs font-bold text-emerald-400">OWNED</span>
                      ) : (
                        <button
                          onClick={() => onBuyBusiness(b.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          Buy ₹{b.cost.toLocaleString()}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <BuildingConstructionComponent
              embedded
              bankBalance={hud.cash}
              builtBuildings={hud.builtBuildings}
              onConstructBuilding={onConstructBuilding}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
};
