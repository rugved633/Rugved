import React, { useState } from 'react';
import {
  ArrowUpCircle,
  Award,
  Bed,
  Car,
  Dumbbell,
  Heart,
  Plane,
  Scissors,
  Shield,
  Shirt,
  Sparkles,
  Train,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import {
  BeardStyleId,
  GameHudState,
  HairStyleId,
  ModalType,
  WeaponId,
  WeaponUpgradeStat,
} from '../game/types';
import {
  BEARDS,
  CHARACTERS,
  getUpgradedWeaponStats,
  getWeaponUpgradeCost,
  HAIR_COLORS,
  HAIRSTYLES,
  MAX_WEAPON_UPGRADE_LEVEL,
  OUTFITS,
  RAILWAY_STATIONS,
  TAXI_DESTINATIONS,
  WEAPONS,
} from '../game/worldData';

interface ShopHomeModalProps {
  modal: Exclude<ModalType, null | 'phone' | 'laptop' | 'map' | 'pause' | 'build' | 'controls'>;
  hud: GameHudState;
  onClose: () => void;
  onBuyWeapon: (id: WeaponId) => void;
  onUpgradeWeapon: (id: WeaponId, stat: WeaponUpgradeStat) => void;
  onBuyArmor: () => void;
  onBuyOutfit: (id: string) => void;
  onSetHairStyle: (style: HairStyleId) => void;
  onSetHairColor: (hex: number) => void;
  onSetBeardStyle: (beard: BeardStyleId) => void;
  onPaintVehicle: (color: number) => void;
  onHomeAction: (action: 'sleep' | 'shower' | 'sofa' | 'date') => void;
  onStartDrivingTest: () => void;
  onWorkout: () => void;
  onPlaySport: (sport: 'cricket' | 'football') => void;
  onBoardExpressTrain: () => void;
  onTravelByTrain: (stationId: string) => void;
  onSpawnRunwayJet: () => void;
  onFlyCharter: (label: string, x: number, z: number, fare: number) => void;
  onStartTaxiJob: () => void;
  onRideTaxi: (destId: string) => void;
}

const CAR_COLORS = [
  { name: 'Crimson Rosso', hex: 0xe11d48 },
  { name: 'Saffron Gold', hex: 0xf59e0b },
  { name: 'Electric Azure', hex: 0x0ea5e9 },
  { name: 'Emerald Jade', hex: 0x10b981 },
  { name: 'Stealth Carbon', hex: 0x18181b },
  { name: 'Pearl White', hex: 0xf8fafc },
];

export const ShopHomeModal: React.FC<ShopHomeModalProps> = ({
  modal,
  hud,
  onClose,
  onBuyWeapon,
  onUpgradeWeapon,
  onBuyArmor,
  onBuyOutfit,
  onSetHairStyle,
  onSetHairColor,
  onSetBeardStyle,
  onPaintVehicle,
  onHomeAction,
  onStartDrivingTest,
  onWorkout,
  onPlaySport,
  onBoardExpressTrain,
  onTravelByTrain,
  onSpawnRunwayJet,
  onFlyCharter,
  onStartTaxiJob,
  onRideTaxi,
}) => {
  const [gunTab, setGunTab] = useState<'armory' | 'upgrade'>('armory');
  const prof = CHARACTERS[hud.characterId];
  const equippedOutfit =
    hud.characterId === 'rugved' ? hud.equippedOutfitRugved : hud.equippedOutfitVinod;

  const is3DShowroom =
    modal === 'gun_shop' || modal === 'dress_shop' || modal === 'barbershop';

  return (
    <div
      className={`fixed inset-0 z-40 flex p-4 md:p-6 ${
        is3DShowroom
          ? 'items-center justify-end pointer-events-none'
          : 'items-center justify-center bg-[#05080f]/82'
      }`}
    >
      {is3DShowroom && (
        <div className="fixed top-5 left-5 px-4 py-2 rounded-lg bg-[#090d14]/90 border border-amber-400/50 text-xs text-amber-300 font-semibold pointer-events-none">
          3D LIVE PREVIEW · {prof.name.toUpperCase()} ({hud.cash.toLocaleString()} ₹)
        </div>
      )}

      <div
        className={`pointer-events-auto w-full rounded-2xl bg-[#0d1320]/96 border border-slate-700 shadow-2xl overflow-hidden ${
          is3DShowroom ? 'max-w-sm mr-1 md:mr-4' : 'max-w-lg'
        }`}
      >
        <div className="px-5 py-4 bg-[#080c15] border-b border-slate-800 flex items-center justify-between">
          <div className="font-display text-2xl text-amber-400 tracking-wider">
            {modal === 'gun_shop' && 'AMMU-BAZAAR 3D GUN SHOP'}
            {modal === 'dress_shop' && '3D TAILOR & FASHION BOUTIQUE'}
            {modal === 'barbershop' && 'BOMBAY 3D BARBERSHOP'}
            {modal === 'car_garage' && 'DESI CUSTOMS MOD GARAGE'}
            {modal === 'home' && `${prof.homeName.toUpperCase()} (${prof.name})`}
            {modal === 'driving_school' && 'BHARAT DRIVING & COLLEGE HUB'}
            {modal === 'gym_club' && 'JUHU FITNESS & POOL CLUB'}
            {modal === 'sports_ground' && 'CRICKET & FOOTBALL STADIUM'}
            {modal === 'railway_station' && 'CENTRAL EXPRESS RAILWAY HUB'}
            {modal === 'airport_terminal' && 'BHARAT INTL. AIRPORT TERMINAL'}
            {modal === 'taxi_stand' && 'KAALI-PEELI TAXI DISPATCH STAND'}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[72vh] overflow-y-auto">
          {modal === 'gun_shop' && (
            <>
              {/* Armory vs Upgrade Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setGunTab('armory')}
                  className={`py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                    gunTab === 'armory'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Armory
                </button>
                <button
                  type="button"
                  onClick={() => setGunTab('upgrade')}
                  className={`py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    gunTab === 'upgrade'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  Upgrade
                </button>
              </div>

              {gunTab === 'armory' ? (
                <>
                  <div className="text-xs text-slate-400">
                    Select any firearm to inspect it live in {prof.name}&apos;s hand:
                  </div>
                  {(Object.keys(WEAPONS) as WeaponId[]).map((wId) => {
                    const w = WEAPONS[wId];
                    const owned = hud.ownedWeapons.includes(wId);
                    const stats = getUpgradedWeaponStats(wId, hud.weaponUpgrades[wId]);
                    return (
                      <div
                        key={wId}
                        className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-sm font-bold text-white">{w.name}</div>
                          <div className="text-xs text-slate-400 font-mono-nums">
                            DMG {stats.damage}
                            {stats.magSize > 0
                              ? ` · MAG ${stats.magSize} · RLD ${stats.reloadTime}s`
                              : ` · Range ${w.range}m`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyWeapon(wId)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                            hud.weaponId === wId
                              ? 'bg-amber-500 text-slate-950'
                              : owned
                                ? 'bg-slate-700 text-white hover:bg-slate-600'
                                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          }`}
                        >
                          {hud.weaponId === wId
                            ? 'EQUIPPED'
                            : owned
                              ? 'EQUIP'
                              : `BUY ₹${w.price}`}
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={onBuyArmor}
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Shield className="w-4 h-4" />
                    Refill Kevlar Armor (₹500)
                  </button>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    Tune your owned weapons for faster reloads, larger mags, and higher impact:
                  </div>
                  {(Object.keys(WEAPONS) as WeaponId[])
                    .filter((wId) => hud.ownedWeapons.includes(wId))
                    .map((wId) => {
                      const w = WEAPONS[wId];
                      const levels = hud.weaponUpgrades[wId] ?? {
                        magLevel: 0,
                        reloadLevel: 0,
                        damageLevel: 0,
                      };
                      const cur = getUpgradedWeaponStats(wId, levels);

                      const rows: {
                        stat: WeaponUpgradeStat;
                        label: string;
                        level: number;
                        detail: string;
                      }[] =
                        wId === 'fists'
                          ? [
                              {
                                stat: 'damage',
                                label: 'Strike Power',
                                level: levels.damageLevel,
                                detail: `DMG ${cur.damage}`,
                              },
                            ]
                          : [
                              {
                                stat: 'mag',
                                label: 'Magazine Capacity',
                                level: levels.magLevel,
                                detail: `${cur.magSize} rds`,
                              },
                              {
                                stat: 'reload',
                                label: 'Reload Speed',
                                level: levels.reloadLevel,
                                detail: `${cur.reloadTime}s`,
                              },
                              {
                                stat: 'damage',
                                label: 'Firepower',
                                level: levels.damageLevel,
                                detail: `DMG ${cur.damage}`,
                              },
                            ];

                      return (
                        <div
                          key={wId}
                          className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-sm font-bold text-white flex items-center gap-2">
                                <span>{w.name}</span>
                                {hud.weaponId === wId && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] font-extrabold text-amber-300">
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono-nums">
                                DMG {cur.damage}
                                {cur.magSize > 0 && ` · MAG ${cur.magSize} · RLD ${cur.reloadTime}s`}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            {rows.map((r) => {
                              const maxed = r.level >= MAX_WEAPON_UPGRADE_LEVEL;
                              const cost = maxed ? 0 : getWeaponUpgradeCost(wId, r.stat, r.level);
                              const canAfford = hud.cash >= cost;
                              return (
                                <div
                                  key={r.stat}
                                  className="px-2.5 py-2 rounded-lg bg-[#0a0f1a] border border-slate-800/90 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                                      <span>{r.label}</span>
                                      <span className="text-[10px] font-mono-nums text-sky-300">
                                        ({r.detail})
                                      </span>
                                    </div>
                                    <div className="mt-1 flex items-center gap-1">
                                      {[0, 1, 2].map((pip) => (
                                        <span
                                          key={pip}
                                          className={`h-1.5 w-6 rounded-sm ${
                                            pip < r.level ? 'bg-emerald-400' : 'bg-slate-800'
                                          }`}
                                        />
                                      ))}
                                      <span className="ml-1 text-[10px] font-mono-nums text-slate-400">
                                        Lv.{r.level}/{MAX_WEAPON_UPGRADE_LEVEL}
                                      </span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={maxed}
                                    onClick={() => onUpgradeWeapon(wId, r.stat)}
                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold font-mono-nums shrink-0 ${
                                      maxed
                                        ? 'bg-slate-800 text-slate-500 cursor-default'
                                        : canAfford
                                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                                          : 'bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer'
                                    }`}
                                  >
                                    {maxed ? 'MAXED' : `₹${cost.toLocaleString()}`}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </>
          )}

          {modal === 'dress_shop' && (
            <div className="grid grid-cols-1 gap-2.5">
              <div className="text-xs text-slate-400">
                Try on tailored outfits live on your 3D character:
              </div>
              {OUTFITS.map((o) => {
                const owned = hud.ownedOutfits.includes(o.id);
                const active = equippedOutfit === o.id;
                return (
                  <div
                    key={o.id}
                    className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="w-6 h-6 rounded-md border border-slate-600"
                        style={{ backgroundColor: `#${o.jacketColor.toString(16).padStart(6, '0')}` }}
                      />
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-1.5">
                          <Shirt className="w-3.5 h-3.5 text-purple-400" />
                          {o.label}
                        </div>
                        <div className="text-xs text-slate-400">
                          {owned ? 'In Wardrobe' : `₹${o.price.toLocaleString()}`}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => onBuyOutfit(o.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-purple-500 hover:bg-purple-400 text-white'
                      }`}
                    >
                      {active ? 'WORN' : owned ? 'WEAR' : 'BUY'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'barbershop' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-rose-400 mb-2 flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5" />
                  3D Hairstyles
                </div>
                <div className="space-y-1.5">
                  {HAIRSTYLES.map((h) => {
                    const active = hud.hairStyle === h.id;
                    return (
                      <button
                        key={h.id}
                        onClick={() => onSetHairStyle(h.id)}
                        className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 text-white border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        <span>{h.label}</span>
                        <span>{active ? 'ACTIVE' : h.price === 0 ? 'FREE' : `₹${h.price}`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Hair Dye Color (₹150)
                </div>
                <div className="flex flex-wrap gap-2">
                  {HAIR_COLORS.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => onSetHairColor(c.hex)}
                      title={c.name}
                      className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                        hud.hairColor === c.hex ? 'border-amber-400 scale-110' : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: `#${c.hex.toString(16).padStart(6, '0')}` }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Beard &amp; Stubble Grooming
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BEARDS.map((b) => {
                    const active = hud.beardStyle === b.id;
                    return (
                      <button
                        key={b.id}
                        onClick={() => onSetBeardStyle(b.id)}
                        className={`p-2 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-rose-500 text-white border-rose-400'
                            : 'bg-slate-900 text-slate-200 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        <div>{b.label}</div>
                        <div className="text-[10px] opacity-80">
                          {active ? 'Groomed' : b.price === 0 ? 'Free' : `₹${b.price}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {modal === 'car_garage' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Wrench className="w-4 h-4 text-sky-400" />
                Park near Desi Customs Garage and pick a metallic respray (₹400):
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {CAR_COLORS.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => onPaintVehicle(c.hex)}
                    className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center gap-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/30"
                      style={{ backgroundColor: `#${c.hex.toString(16).padStart(6, '0')}` }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {modal === 'home' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
                Welcome home, <strong className="text-white">{prof.name}</strong>! Your wife{' '}
                <strong className="text-rose-300">{prof.wifeName}</strong> is here.
              </div>
              <button
                onClick={() => {
                  onHomeAction('sleep');
                  onClose();
                }}
                className="w-full p-3 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/50 flex items-center gap-3 text-left cursor-pointer"
              >
                <Bed className="w-5 h-5 text-indigo-300" />
                <div>
                  <div className="text-sm font-bold text-white">Bed: Sleep Mode Until Morning</div>
                  <div className="text-xs text-slate-400">Heal 100% &amp; clear police wanted stars</div>
                </div>
              </button>
              <button
                onClick={() => {
                  onHomeAction('date');
                  onClose();
                }}
                className="w-full p-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 flex items-center gap-3 text-left cursor-pointer"
              >
                <Heart className="w-5 h-5 text-rose-400" />
                <div>
                  <div className="text-sm font-bold text-white">
                    Romantic Dinner &amp; Hangout with {prof.wifeName}
                  </div>
                  <div className="text-xs text-slate-400">Relationship +15%, Health 100% &amp; Armor +25</div>
                </div>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    onHomeAction('shower');
                    onClose();
                  }}
                  className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-cyan-300" />
                  Take Shower
                </button>
                <button
                  onClick={() => {
                    onHomeAction('sofa');
                    onClose();
                  }}
                  className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  Relax on Sofa
                </button>
              </div>
            </div>
          )}

          {modal === 'driving_school' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
                Status:{' '}
                <span className={hud.hasDrivingLicense ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                  {hud.hasDrivingLicense ? 'LICENSED DRIVER' : 'NO LICENSE YET'}
                </span>
                <p className="mt-1 text-slate-400">
                  Complete the 8-checkpoint city road test in a car or bike to earn your official license and ₹3,500!
                </p>
              </div>
              <button
                onClick={() => {
                  onStartDrivingTest();
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                Start Driving License Test
              </button>
            </div>
          )}

          {modal === 'gym_club' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
                Fitness Level: <strong className="text-emerald-400">{hud.staminaLevel} / 5</strong> · Max Health:{' '}
                <strong className="text-white">{hud.maxHealth}</strong>
              </div>
              <button
                onClick={() => {
                  onWorkout();
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Dumbbell className="w-4 h-4" />
                Train &amp; Swim Lap (+20 Max Health)
              </button>
            </div>
          )}

          {modal === 'sports_ground' && (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  onPlaySport('cricket');
                  onClose();
                }}
                className="p-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-center cursor-pointer"
              >
                <Trophy className="w-6 h-6 text-amber-400 mx-auto mb-2" />
                <div className="text-sm font-bold text-white">Play Cricket</div>
                <div className="text-xs text-emerald-300 mt-1">Win ₹1,800</div>
              </button>
              <button
                onClick={() => {
                  onPlaySport('football');
                  onClose();
                }}
                className="p-4 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-center cursor-pointer"
              >
                <Trophy className="w-6 h-6 text-sky-400 mx-auto mb-2" />
                <div className="text-sm font-bold text-white">Play Football</div>
                <div className="text-xs text-sky-300 mt-1">Win ₹1,500</div>
              </button>
            </div>
          )}

          {modal === 'railway_station' && (
            <div className="space-y-3">
              <button
                onClick={() => {
                  onBoardExpressTrain();
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Train className="w-4 h-4" />
                Board Live Moving Mumbai Express Train (Free)
              </button>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 pt-1">
                Express Ticketed Destinations
              </div>
              <div className="space-y-2">
                {RAILWAY_STATIONS.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      onTravelByTrain(st.id);
                      onClose();
                    }}
                    className="w-full p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{st.name}</div>
                      <div className="text-[11px] text-slate-400">Platform Track Arrival</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-xs font-mono-nums font-bold text-sky-300">
                      ₹{st.fare}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {modal === 'airport_terminal' && (
            <div className="space-y-3">
              <button
                onClick={() => {
                  onSpawnRunwayJet();
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plane className="w-4 h-4" />
                Pilot Runway Bharat Jet (Takeoff Control)
              </button>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 pt-1">
                Bharat Air Charter Flights
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Mafia Island Helipad', x: 162, z: 158, fare: 1200 },
                  { label: 'Juhu Beach Strip', x: 74, z: 18, fare: 450 },
                  { label: 'Konkan Village Fields', x: -86, z: 12, fare: 500 },
                  { label: 'Mumbai Downtown Core', x: 0, z: 14, fare: 400 },
                ].map((f) => (
                  <button
                    key={f.label}
                    onClick={() => {
                      onFlyCharter(f.label, f.x, f.z, f.fare);
                      onClose();
                    }}
                    className="w-full p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{f.label}</div>
                      <div className="text-[11px] text-slate-400">Direct Charter Drop</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-400/40 text-xs font-mono-nums font-bold text-amber-300">
                      ₹{f.fare}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {modal === 'taxi_stand' && (
            <div className="space-y-3">
              <button
                onClick={() => {
                  onStartTaxiJob();
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Car className="w-4 h-4" />
                Start Kaali-Peeli Taxi Fare Job (Earn Cash)
              </button>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 pt-1">
                Book Instant Kaali-Peeli Cab Ride
              </div>
              <div className="space-y-2">
                {TAXI_DESTINATIONS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      onRideTaxi(d.id);
                      onClose();
                    }}
                    className="w-full p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{d.label}</div>
                      <div className="text-[11px] text-slate-400">Metered Cab Transfer</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-xs font-mono-nums font-bold text-emerald-300">
                      ₹{d.fare}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
