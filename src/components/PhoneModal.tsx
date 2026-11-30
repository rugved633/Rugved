import React, { useState } from 'react';
import {
  CalendarCheck,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  Crosshair,
  Heart,
  HeartHandshake,
  Home,
  Mic,
  Music,
  PhoneCall,
  Plus,
  Radio,
  SkipBack,
  SkipForward,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { gameAudio, INDIAN_FM_STATIONS } from '../game/audio';
import { CharacterId, GameHudState, VehicleType, WeatherType } from '../game/types';
import { CHARACTERS, VEHICLE_LABELS } from '../game/worldData';

interface PhoneModalProps {
  hud: GameHudState;
  onClose: () => void;
  onSwitchChar: (id: CharacterId) => void;
  onCallCrew: () => void;
  onDeliverVehicle: (type: VehicleType) => void;
  onSetWeather: (w: WeatherType) => void;
  onTeleport: (x: number, z: number, label: string) => void;
  onSpouseDate: () => void;
  onStartTaxiJob: () => void;
  onDismissGang: () => void;
  onSelectStation: (stationId: string) => void;
  onPrevStation: () => void;
  onNextStation: () => void;
  onPlayTalkSegment: () => void;
  onToggleMusic: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSelectTrack: (trackIndex: number) => void;
  onAddCustomSongs: (files: FileList) => void;
  onRemoveCustomSong: (id: string) => void;
}

export const PhoneModal: React.FC<PhoneModalProps> = ({
  hud,
  onClose,
  onSwitchChar,
  onCallCrew,
  onDeliverVehicle,
  onSetWeather,
  onTeleport,
  onSpouseDate,
  onStartTaxiJob,
  onDismissGang,
  onSelectStation,
  onPrevStation,
  onNextStation,
  onPlayTalkSegment,
  onToggleMusic,
  onPrevTrack,
  onNextTrack,
  onSelectTrack,
  onAddCustomSongs,
  onRemoveCustomSong,
}) => {
  const [tab, setTab] = useState<'contacts' | 'daily' | 'garage' | 'radio' | 'climate'>(
    'contacts',
  );
  const prof = CHARACTERS[hud.characterId];
  const rel = hud.characterId === 'rugved' ? hud.relationshipRugved : hud.relationshipVinod;
  const activeStation =
    INDIAN_FM_STATIONS.find((s) => s.id === hud.radioStationId) ?? INDIAN_FM_STATIONS[0];
  const dailyDoneCount = hud.dailyMissions.missions.filter((m) => m.completed).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05080f]/80 p-4">
      <div className="w-full max-w-sm rounded-3xl bg-[#0e1422] border-4 border-slate-700 shadow-2xl overflow-hidden">
        {/* Phone Top Notch */}
        <div className="px-5 py-3 bg-[#090d16] border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono-nums text-emerald-400">BHARAT 5G · ENCRYPTED</div>
            <div className="font-display text-2xl text-white tracking-wider">SYNDICATE PHONE</div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* App Tabs */}
        <div className="grid grid-cols-5 border-b border-slate-800 bg-[#0b101b]">
          {[
            { id: 'contacts', label: 'Crew', icon: <Users className="w-3.5 h-3.5" /> },
            {
              id: 'daily',
              label: `Daily ${dailyDoneCount}/${hud.dailyMissions.missions.length}`,
              icon: <CalendarCheck className="w-3.5 h-3.5" />,
            },
            { id: 'garage', label: 'Cars', icon: <Car className="w-3.5 h-3.5" /> },
            { id: 'radio', label: 'FM', icon: <Radio className="w-3.5 h-3.5" /> },
            { id: 'climate', label: 'Sky', icon: <CloudRain className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`py-2.5 px-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                tab === t.id
                  ? 'text-amber-400 border-b-2 border-amber-400 bg-slate-900/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.icon}
              <span className="truncate max-w-full">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
          {tab === 'contacts' && (
            <>
              {/* Switch Character */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">
                    Protagonist Switch [Tab]
                  </span>
                  <span className="text-[10px] font-mono-nums text-emerald-300 truncate">
                    Partner: {hud.partnerHealth} HP · {hud.partnerDistrict}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['rugved', 'vinod'] as CharacterId[]).map((id) => {
                    const cProf = CHARACTERS[id];
                    const active = hud.characterId === id;
                    return (
                      <button
                        key={id}
                        onClick={() => {
                          onSwitchChar(id);
                          onClose();
                        }}
                        className={`p-2 rounded-lg text-left border cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{cProf.name}</div>
                        <div
                          className={`text-[10px] font-semibold truncate ${
                            active ? 'text-slate-900' : 'text-amber-300'
                          }`}
                        >
                          {cProf.traitLabel}
                        </div>
                        <div
                          className={`text-[9.5px] leading-tight mt-0.5 line-clamp-2 ${
                            active ? 'text-slate-900/85' : 'text-slate-400'
                          }`}
                        >
                          {cProf.traitSummary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Gangster Backup */}
              <button
                onClick={() => {
                  onCallCrew();
                  onClose();
                }}
                className="w-full p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-between cursor-pointer"
              >
                <div className="text-left">
                  <div className="text-sm font-bold text-white">Rohan &amp; Vikram (Gangsters)</div>
                  <div className="text-xs text-slate-400">
                    {hud.crewActive ? 'Active on street backup' : 'Call 2 armed crew allies'}
                  </div>
                </div>
                <PhoneCall className="w-4 h-4 text-emerald-400" />
              </button>

              {/* Recruited Street Gang Squad & Gang Loyalty Roster */}
              <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-left">
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <HeartHandshake className="w-4 h-4 text-emerald-400" />
                      <span>
                        Gang Squad ({hud.gangCount}/{hud.gangMax})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {hud.gangLoyalty.activeAllies > 0
                        ? `Avg Lv.${hud.gangLoyalty.avgLevel} ${hud.gangLoyalty.rankTitle} · ${hud.gangLoyalty.avgAccuracyPct}% Acc · ${hud.gangLoyalty.avgMaxHp} Max HP`
                        : 'Recruit street citizens [R] — longer survival boosts Accuracy & HP'}
                    </div>
                  </div>
                  {hud.gangCount > 0 && (
                    <button
                      onClick={() => {
                        onDismissGang();
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-[11px] font-bold text-rose-200 cursor-pointer shrink-0"
                    >
                      Dismiss
                    </button>
                  )}
                </div>

                {hud.gangLoyalty.roster.length > 0 && (
                  <div className="space-y-1.5 pt-1.5 border-t border-slate-800">
                    {hud.gangLoyalty.roster.map((m) => (
                      <div
                        key={m.id}
                        className="p-2 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-white truncate">
                            {m.name}
                            {m.isCrew ? ' (Crew)' : ''}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[9.5px] font-mono-nums font-extrabold text-emerald-300 shrink-0">
                            LV.{m.level} {m.rankTitle.toUpperCase()}
                          </span>
                        </div>
                        <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                            style={{ width: `${m.level >= 5 ? 100 : m.progressPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[9.5px] font-mono-nums text-slate-300">
                          <span className="inline-flex items-center gap-1 text-cyan-300">
                            <Crosshair className="w-2.5 h-2.5" />
                            Acc {m.accuracyPct}%
                          </span>
                          <span className="text-emerald-300">
                            HP {m.hp}/{m.maxHp}
                          </span>
                          <span className="text-slate-400">
                            {m.kills}K · {m.survivalSec}s
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Kaali-Peeli Taxi Dispatch */}
              <button
                onClick={() => {
                  onStartTaxiJob();
                  onClose();
                }}
                className="w-full p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/30 flex items-center justify-between cursor-pointer"
              >
                <div className="text-left">
                  <div className="text-sm font-bold text-amber-300">Kaali-Peeli Taxi Dispatch</div>
                  <div className="text-xs text-slate-400">
                    Start metered cab fare mission &amp; earn cash
                  </div>
                </div>
                <Car className="w-4 h-4 text-amber-400" />
              </button>

              {/* Wife / Home Life */}
              <div className="p-3 rounded-xl bg-slate-900 border border-rose-500/30">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                      {prof.wifeName} (Wife)
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{prof.wifeTrait}</div>
                  </div>
                  <span className="text-xs font-mono-nums text-rose-300 font-bold">{rel}%</span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      onSpouseDate();
                      onClose();
                    }}
                    className="py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-xs font-bold text-rose-200 cursor-pointer"
                  >
                    Evening Date
                  </button>
                  <button
                    onClick={() => {
                      onTeleport(prof.homePos[0], prof.homePos[1] + 6, prof.homeName);
                      onClose();
                    }}
                    className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Home className="w-3 h-3" />
                    Go Home
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'daily' && (
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-xl bg-cyan-950/35 border border-cyan-500/40 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                    Daily Contracts · Cycle #{hud.dailyMissions.cycleNumber}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    Grants bonus currency &amp; gang loyalty XP
                    {hud.pendingLoyaltyXp > 0 && ` · ${hud.pendingLoyaltyXp} XP banked`}
                  </div>
                </div>
                <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono-nums font-bold text-amber-300 flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3 text-amber-400" />
                  {hud.dailyTimeRemainingLabel}
                </span>
              </div>

              {hud.dailyMissions.missions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.goal)) * 100));
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border ${
                      m.completed
                        ? 'bg-emerald-950/25 border-emerald-500/50'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">{m.title}</span>
                      {m.completed ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          DONE
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono-nums font-bold text-emerald-300">
                          +₹{m.rewardCash.toLocaleString()} · <span className="text-amber-300">+{m.rewardLoyaltyXp} XP</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {m.description}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            m.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono-nums font-bold text-slate-300">
                        {m.progress}/{m.goal}
                      </span>
                    </div>
                  </div>
                );
              })}

              <div
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                  hud.dailyMissions.sweepBonusAwarded
                    ? 'bg-emerald-950/35 border-emerald-400/60'
                    : 'bg-amber-950/25 border-amber-500/40'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy
                    className={`w-4 h-4 shrink-0 ${
                      hud.dailyMissions.sweepBonusAwarded ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-white truncate">
                      24h Sweep Bonus ({dailyDoneCount}/{hud.dailyMissions.missions.length})
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">
                      {hud.dailyMissions.sweepBonusAwarded
                        ? 'All 3 contracts cleared!'
                        : 'Clear all 3 within 24h'}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono-nums font-extrabold text-amber-300 shrink-0">
                  +₹{hud.dailyMissions.sweepBonusCash.toLocaleString()} · +{hud.dailyMissions.sweepBonusLoyaltyXp} XP
                </span>
              </div>
            </div>
          )}

          {tab === 'garage' && (
            <div className="space-y-2">
              <div className="text-xs text-slate-400">
                Instant syndicate drop right beside you:
              </div>
              {(
                [
                  'supercar',
                  'sedan',
                  'suv',
                  'muscle',
                  'taxi',
                  'autorickshaw',
                  'bike',
                  'bus',
                  'helicopter',
                  'airplane',
                  'horse',
                  'submarine',
                ] as VehicleType[]
              ).map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    onDeliverVehicle(v);
                    onClose();
                  }}
                  className="w-full p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="text-xs font-bold text-white">{VEHICLE_LABELS[v]}</span>
                  <span className="text-[11px] font-semibold text-amber-400">Deliver</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'radio' && (
            <div className="space-y-3">
              {/* Digital Indian FM Tuner Display */}
              <div
                className="p-3.5 rounded-2xl bg-[#070b14] border-2 shadow-inner"
                style={{ borderColor: `${activeStation.accentColor}88` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-nums uppercase tracking-widest text-slate-300">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        hud.musicEnabled && !hud.muted ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                      }`}
                    />
                    {hud.muted ? 'Audio Muted' : hud.musicEnabled ? 'ON AIR · INDIAN FM' : 'RADIO OFF'}
                  </span>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700"
                    style={{ color: activeStation.accentColor }}
                  >
                    {activeStation.host}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onPrevStation}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                    title="Previous FM Station"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center min-w-0 flex-1">
                    <div
                      className="font-display text-3xl tracking-wider leading-none"
                      style={{ color: activeStation.accentColor }}
                    >
                      {activeStation.freq}
                    </div>
                    <div className="text-xs font-extrabold text-white truncate mt-0.5">
                      {activeStation.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{activeStation.tagline}</div>
                  </div>
                  <button
                    type="button"
                    onClick={onNextStation}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                    title="Next FM Station"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Live Talk-Show Segment or Music Track Readout */}
                {hud.radioSegmentTitle && hud.radioSegmentText ? (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-sky-950/60 border border-sky-400/50">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                      <Mic className="w-3 h-3" />
                      <span>Talk Show · {hud.radioSegmentTitle}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-100 leading-snug">
                      &ldquo;{hud.radioSegmentText}&rdquo;
                    </p>
                  </div>
                ) : (
                  <div className="mt-2.5 p-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center gap-2">
                    <Music className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-white truncate">
                        {hud.currentTrackTitle}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {hud.currentTrackArtist}
                      </div>
                    </div>
                  </div>
                )}

                {/* Playback & Talk-Show Trigger Controls */}
                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={onPrevTrack}
                    className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                    title="Previous Song"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMusic}
                    className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      hud.musicEnabled
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {hud.musicEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    {hud.musicEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={onNextTrack}
                    className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                    title="Next Song"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onPlayTalkSegment}
                    className="py-1.5 px-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-extrabold text-amber-300 flex items-center justify-center gap-1 cursor-pointer"
                    title="Play Station Talk-Show Segment"
                  >
                    <Mic className="w-3 h-3" />
                    <span>RJ Bit</span>
                  </button>
                </div>
              </div>

              {/* Station List */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Select Indian FM Station
                </div>
                {INDIAN_FM_STATIONS.map((st) => {
                  const selected = st.id === activeStation.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onSelectStation(st.id)}
                      className={`w-full p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-800 border-amber-400'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: st.accentColor }}
                          />
                          <span className="text-xs font-extrabold text-white truncate">
                            {st.freq} · {st.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono-nums text-slate-400 shrink-0">
                          {st.trackIndices.length} Songs · {st.talkSegments.length} Bits
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate pl-4">
                        {st.host} — {st.tagline}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Curated Tracks + Custom Songs on Current Station */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Tracks on {activeStation.freq}
                  </div>
                  <label className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-[10px] font-extrabold text-emerald-200 cursor-pointer">
                    <Plus className="w-3 h-3" />
                    <span>Add Songs (.mp3)</span>
                    <input
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.ogg"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          onAddCustomSongs(e.target.files);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="space-y-1">
                  {(() => {
                    const playlist = gameAudio.getPlaylist();
                    const pool = gameAudio.getStationTrackIndices(activeStation);
                    return pool.map((idx) => {
                      const tr = playlist[idx];
                      if (!tr) return null;
                      const active = hud.currentTrackIndex === idx;
                      return (
                        <div
                          key={tr.id}
                          className={`w-full px-2.5 py-1.5 rounded-lg border flex items-center justify-between text-[11px] ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/60 text-amber-200 font-bold'
                              : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectTrack(idx)}
                            className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate">{tr.title}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">{tr.artist}</span>
                          </button>
                          {tr.isCustom && (
                            <button
                              type="button"
                              onClick={() => onRemoveCustomSong(tr.id)}
                              className="ml-2 p-1 rounded hover:bg-rose-500/25 text-rose-400 cursor-pointer shrink-0"
                              title="Remove Custom Song"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          )}

          {tab === 'climate' && (
            <div className="space-y-2">
              <div className="text-xs text-slate-400">Control India Coast Weather &amp; Time:</div>
              {(['sunny', 'sunset', 'night', 'monsoon', 'mist'] as WeatherType[]).map((w) => (
                <button
                  key={w}
                  onClick={() => {
                    onSetWeather(w);
                    onClose();
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left text-xs font-bold capitalize cursor-pointer ${
                    hud.weather === w
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 text-white border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {w} Climate
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
