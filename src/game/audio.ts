import { CharacterId, DialogueAudioSample, VehicleType, WeaponId } from './types';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  src: string;
  isCustom?: boolean;
}

interface StoredCustomSong {
  id: string;
  title: string;
  artist: string;
  blob: Blob;
  addedAt: number;
}

const CUSTOM_SONGS_DB = 'bharat_vice_custom_songs_v1';
const CUSTOM_SONGS_STORE = 'songs';

function openSongsDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(CUSTOM_SONGS_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CUSTOM_SONGS_STORE)) {
          db.createObjectStore(CUSTOM_SONGS_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const GAME_PLAYLIST: MusicTrack[] = [
  {
    id: 'bairan_barsaat_mashup',
    title: 'Bairan x Barsaat (Romantic Mashup)',
    artist: 'Fusiq x Spider-Man Banjaare',
    src: '/assets/aistudio/Bairan_x_Barsaat_Mashup_Fusiq_Barsaat_x_Spider-Man_Banjaare_Romantic_Mashup_2026_78db2b70.mp3',
  },
  {
    id: 'yeda_yung_remix',
    title: 'Yeda Yung Remix (Marathi Rap Mashup)',
    artist: 'DJ Nonstop Berry Music',
    src: '/assets/aistudio/Yeda_Yung_Remix_Marathi_Rap_Mashup_Trending_Marathi_Songs_DJ_NONSTOP_BERRY_MUSIC_7c88e00e.mp3',
  },
  {
    id: 'yeda_yung',
    title: 'Yeda Yung',
    artist: 'Yung DSA',
    src: '/assets/aistudio/YUNG_DSA_-_YEDA_YUNG_OFFICIAL_MUSIC_VIDEO_PROD_BY_YD__yeardown_2024_03f116f8.mp3',
  },
  {
    id: 'phiri_phiri_nach_pora',
    title: 'Phiri Phiri Nach Pora (Ahirani)',
    artist: 'Babu More & Shrawani More',
    src: '/assets/aistudio/Phiri_phiri_nach_pora_new_ahirani_song_female_version_khandeshi_song_babu_more_shrawani_more_0fca406c.mp3',
  },
  {
    id: 'pahije',
    title: 'Pahije',
    artist: 'Sanju Rathod & G-SPXRK',
    src: '/assets/aistudio/Pahije__Official_Music_Video__Sanju_Rathod_Juilee_Joglekar_G-SPXRK_Ft._Saumya_Kamble_b6fb67ab.mp3',
  },
  {
    id: 'millionaire',
    title: 'Millionaire',
    artist: 'Yo Yo Honey Singh',
    src: '/assets/aistudio/MILLIONAIRE_SONG__Full_Video___YoYoHoneySingh_GLORY_BHUSHAN_KUMAR_0de5be1e.mp3',
  },
];

export interface RadioTalkSegment {
  id: string;
  title: string;
  script: string;
  durationSec: number;
}

export interface IndianFmStation {
  id: string;
  freq: string;
  name: string;
  tagline: string;
  host: string;
  accentColor: string;
  trackIndices: number[]; // indices into GAME_PLAYLIST; empty = talk-dominant station with music bed
  talkSegments: RadioTalkSegment[];
}

export const INDIAN_FM_STATIONS: IndianFmStation[] = [
  {
    id: 'mirchi_983',
    freq: '98.3 FM',
    name: 'Radio Mirchi Mumbai',
    tagline: 'Gully Rap, Street Heat & RJ Bantai',
    host: 'RJ Bantai',
    accentColor: '#f59e0b',
    trackIndices: [0, 1, 2, 5],
    talkSegments: [
      {
        id: 'mirchi_traffic',
        title: 'Sea Link Traffic Roast',
        script:
          'Namaste Mumbai! Traffic alert on Bandra-Worli Sea Link — someone parked a Garuda Chopper right next to the vada pav stall again. Bhai, chutney le lo par runway chhod do!',
        durationSec: 7.5,
      },
      {
        id: 'mirchi_tax',
        title: 'Syndicate Tax Advice',
        script:
          'Caller Pappu asks if liberating gold bullion from the Reserve Bank counts as a festive bonus. RJ Bantai says: only if you outrun five stars in an auto-rickshaw!',
        durationSec: 7.5,
      },
      {
        id: 'mirchi_tower',
        title: 'Rugved City Neon Check',
        script:
          'Shoutout to Rugved City Tower glowing brighter than my Diwali fairy lights! If your sunglasses stay on at midnight, you are officially driving past Neon Boulevard.',
        durationSec: 7.2,
      },
    ],
  },
  {
    id: 'khandesh_1042',
    freq: '104.2 FM',
    name: 'Suno Khandesh Hits',
    tagline: 'Ahirani Folk Beats, Desi Swag & RJ Chacha',
    host: 'RJ Chacha',
    accentColor: '#10b981',
    trackIndices: [3, 4, 1],
    talkSegments: [
      {
        id: 'khandesh_horse',
        title: 'Konkan Horse Drag Race',
        script:
          'Breaking news from Konkan Village! Sarpanch Kaka’s Marwari stallion just overtook a Vortex V12 Supercar on the dirt track — zero petrol, 100% pure jaggery power!',
        durationSec: 7.5,
      },
      {
        id: 'khandesh_chai',
        title: 'Chacha’s Chai Prescription',
        script:
          'Doctor bolte hain rest lo, par RJ Chacha bolta hai ek cutting masala chai at Bazaar Tapri heals 25 HP faster than any hospital bill!',
        durationSec: 7.0,
      },
      {
        id: 'khandesh_mango',
        title: 'Alphonso Market Watch',
        script:
          'Bazaar mango prices just hit record highs! Hawkers say if you buy a dozen today, you get one free life advice about not drifting near police cruisers.',
        durationSec: 7.2,
      },
    ],
  },
  {
    id: 'red_935',
    freq: '93.5 FM',
    name: 'BollyBlast Red FM',
    tagline: 'Midnight Club Mix & RJ Simran',
    host: 'RJ Simran',
    accentColor: '#ec4899',
    trackIndices: [0, 5, 4, 2],
    talkSegments: [
      {
        id: 'red_audition',
        title: 'Film City Casting Call',
        script:
          'West End Film City needs 50 extras who do NOT sprint away screaming the moment someone tests a 9mm near a dramatic slow-motion car jump!',
        durationSec: 7.5,
      },
      {
        id: 'red_romance',
        title: 'RJ Simran’s Date Doctor',
        script:
          'Relationship tip of the evening: when taking Ananya or Meera for a coastal drive, maybe wash the bullet holes off the sedan bumper first!',
        durationSec: 7.2,
      },
      {
        id: 'red_party',
        title: 'Juhu Sunset Afterparty',
        script:
          'DJ Maya at Juhu Sunset Club is spinning nonstop heat tonight! Dress code: Royal Bandhgala Gold, Neon Violet, or whatever survives a street race.',
        durationSec: 7.2,
      },
    ],
  },
  {
    id: 'talk_1078',
    freq: '107.8 FM',
    name: 'Mumbai Talk & Satire',
    tagline: '24/7 Comedy Debate, Caller Roast & Lo-Fi Groove',
    host: 'RJ Kabir & Aunty Bubbles',
    accentColor: '#38bdf8',
    trackIndices: [0, 1, 3],
    talkSegments: [
      {
        id: 'talk_sub',
        title: 'Submarine Parking Mystery',
        script:
          'Aunty Bubbles here! Who keeps diving the Nautilus Submarine under the Sea Link just to avoid paying the ₹120 taxi fare? My neighbor saw fish wearing sunglasses!',
        durationSec: 8.0,
      },
      {
        id: 'talk_police',
        title: 'Citizen 100 Hotline Roast',
        script:
          'RJ Kabir reporting: citizens are so fast with their phones now, you cannot even sneeze near a diamond museum without three aunties dialing 100!',
        durationSec: 7.8,
      },
      {
        id: 'talk_garage',
        title: 'Desi Mod Garage Review',
        script:
          'Five-star review for Aarav at Desi Mod Garage: brought in a smoking Bajaj auto-rickshaw with two flat tires, drove out glowing neon gold in three seconds flat!',
        durationSec: 7.8,
      },
      {
        id: 'talk_race',
        title: 'Underground Street Race Gossip',
        script:
          'Vikram Nitro claims nobody beats his circuit time in Juhu — until someone took a shortcut straight through the cricket ground outfield!',
        durationSec: 7.5,
      },
    ],
  },
];

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenTimer = 0;

  private musicEnabled = true;
  private bgmAudio: HTMLAudioElement | null = null;
  private customTracks: MusicTrack[] = [];
  private customLoaded = false;
  private trackIndex = 0;
  private stationIndex = 0;
  private stationTrackPos = 0;
  private talkSegmentPos = 0;
  private activeTalkSegment: RadioTalkSegment | null = null;
  private talkRemainingSec = 0;
  private autoTalkCooldownSec = 34;
  private shouldPlayBgm = false;
  private playRetryCooldown = 0;
  private consecutiveErrors = 0;
  private gestureHookAttached = false;
  private onTrackChangeCb: ((track: MusicTrack, index: number) => void) | null = null;
  private onRadioChangeCb: (() => void) | null = null;
  private dialogueDuckTimer: number | null = null;
  private isSpeakingDialogueSample = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureBgmElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (this.bgmAudio) return this.bgmAudio;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = 0.4;
    audio.loop = false;
    const allTracks = this.getPlaylist();
    audio.src = (allTracks[this.trackIndex] ?? GAME_PLAYLIST[0]).src;

    audio.addEventListener('playing', () => {
      this.consecutiveErrors = 0;
    });

    audio.addEventListener('ended', () => {
      this.advanceTrack(1, true);
    });

    audio.addEventListener('error', () => {
      this.consecutiveErrors += 1;
      const total = this.getPlaylist().length;
      if (this.consecutiveErrors < total && this.shouldPlayBgm) {
        this.advanceTrack(1, true);
      }
    });

    this.bgmAudio = audio;
    return audio;
  }

  private attachGestureRetry() {
    if (this.gestureHookAttached || typeof window === 'undefined') return;
    this.gestureHookAttached = true;
    const retry = () => {
      this.gestureHookAttached = false;
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
      if (this.shouldPlayBgm && this.musicEnabled && !this.muted) {
        this.tryPlayBgm();
      }
    };
    window.addEventListener('pointerdown', retry, { once: true });
    window.addEventListener('keydown', retry, { once: true });
  }

  private tryPlayBgm() {
    const audio = this.ensureBgmElement();
    if (!audio || this.muted || !this.musicEnabled) return;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        this.attachGestureRetry();
      });
    }
  }

  public getPlaylist(): MusicTrack[] {
    return [...GAME_PLAYLIST, ...this.customTracks];
  }

  public getStationTrackIndices(station?: IndianFmStation): number[] {
    const st = station ?? this.getCurrentStation();
    const base = st.trackIndices.length > 0 ? st.trackIndices : GAME_PLAYLIST.map((_, i) => i);
    const customIndices = this.customTracks.map((_, idx) => GAME_PLAYLIST.length + idx);
    return [...base, ...customIndices];
  }

  public async initCustomSongs(): Promise<MusicTrack[]> {
    if (this.customLoaded) return this.customTracks;
    this.customLoaded = true;
    const db = await openSongsDb();
    if (!db) return this.customTracks;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(CUSTOM_SONGS_STORE, 'readonly');
        const store = tx.objectStore(CUSTOM_SONGS_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = (req.result as StoredCustomSong[] | undefined) ?? [];
          rows.sort((a, b) => a.addedAt - b.addedAt);
          this.customTracks = rows.map((row) => ({
            id: row.id,
            title: row.title,
            artist: row.artist,
            src: URL.createObjectURL(row.blob),
            isCustom: true,
          }));
          if (this.onRadioChangeCb) {
            this.onRadioChangeCb();
          }
          resolve(this.customTracks);
        };
        req.onerror = () => resolve(this.customTracks);
      } catch {
        resolve(this.customTracks);
      }
    });
  }

  public async addCustomSongs(files: FileList | File[]): Promise<MusicTrack[]> {
    const list = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(f.name));
    if (list.length === 0) return [];
    const db = await openSongsDb();
    const added: MusicTrack[] = [];

    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_]+/g, ' ').trim() || `Custom Track ${this.customTracks.length + 1}`;
      const record: StoredCustomSong = {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${i}`,
        title: cleanName,
        artist: 'Your Library',
        blob: file,
        addedAt: Date.now() + i,
      };
      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(CUSTOM_SONGS_STORE, 'readwrite');
            tx.objectStore(CUSTOM_SONGS_STORE).put(record);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
      const track: MusicTrack = {
        id: record.id,
        title: record.title,
        artist: record.artist,
        src: URL.createObjectURL(file),
        isCustom: true,
      };
      this.customTracks.push(track);
      added.push(track);
    }

    if (added.length > 0) {
      const firstNewIndex = GAME_PLAYLIST.length + this.customTracks.length - added.length;
      this.selectTrack(firstNewIndex, true);
    }
    return added;
  }

  public async removeCustomSong(id: string): Promise<void> {
    const idx = this.customTracks.findIndex((t) => t.id === id);
    if (idx < 0) return;
    const removedGlobalIdx = GAME_PLAYLIST.length + idx;
    const [removed] = this.customTracks.splice(idx, 1);
    if (removed?.src.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(removed.src);
      } catch {
        // ignore
      }
    }
    const db = await openSongsDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(CUSTOM_SONGS_STORE, 'readwrite');
          tx.objectStore(CUSTOM_SONGS_STORE).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
    if (this.trackIndex === removedGlobalIdx) {
      this.selectTrack(0, true);
    } else if (this.trackIndex > removedGlobalIdx) {
      this.trackIndex -= 1;
    }
    if (this.onRadioChangeCb) {
      this.onRadioChangeCb();
    }
  }

  private advanceTrack(delta: number, notify: boolean): MusicTrack {
    const station = this.getCurrentStation();
    const pool = this.getStationTrackIndices(station);
    const playlist = this.getPlaylist();
    this.stationTrackPos = ((this.stationTrackPos + delta) % pool.length + pool.length) % pool.length;
    this.trackIndex = pool[this.stationTrackPos] ?? 0;
    const track = playlist[this.trackIndex] ?? playlist[0];
    const audio = this.ensureBgmElement();
    if (audio) {
      audio.src = track.src;
      audio.currentTime = 0;
      if (this.shouldPlayBgm && this.musicEnabled && !this.muted) {
        this.tryPlayBgm();
      }
    }
    if (notify && this.onTrackChangeCb) {
      this.onTrackChangeCb(track, this.trackIndex);
    }
    if (notify && this.onRadioChangeCb) {
      this.onRadioChangeCb();
    }
    return track;
  }

  public setOnTrackChange(cb: ((track: MusicTrack, index: number) => void) | null) {
    this.onTrackChangeCb = cb;
  }

  public setOnRadioChange(cb: (() => void) | null) {
    this.onRadioChangeCb = cb;
  }

  public getCurrentStation(): IndianFmStation {
    return INDIAN_FM_STATIONS[this.stationIndex] ?? INDIAN_FM_STATIONS[0];
  }

  public getStationIndex(): number {
    return this.stationIndex;
  }

  public getActiveTalkSegment(): RadioTalkSegment | null {
    return this.activeTalkSegment;
  }

  public getCurrentTrack(): MusicTrack {
    const playlist = this.getPlaylist();
    return playlist[this.trackIndex] ?? playlist[0];
  }

  public getTrackIndex(): number {
    return this.trackIndex;
  }

  public selectRadioStation(stationIdOrIndex: string | number, notify = true): IndianFmStation {
    const idx =
      typeof stationIdOrIndex === 'number'
        ? ((stationIdOrIndex % INDIAN_FM_STATIONS.length) + INDIAN_FM_STATIONS.length) %
          INDIAN_FM_STATIONS.length
        : Math.max(
            0,
            INDIAN_FM_STATIONS.findIndex((s) => s.id === stationIdOrIndex),
          );
    this.stationIndex = idx;
    const station = this.getCurrentStation();
    this.stationTrackPos = 0;
    this.talkSegmentPos = 0;
    const pool = this.getStationTrackIndices(station);
    this.trackIndex = pool[0] ?? 0;
    const audio = this.ensureBgmElement();
    const track = this.getCurrentTrack();
    if (audio) {
      audio.src = track.src;
      audio.currentTime = 0;
      if (this.shouldPlayBgm && this.musicEnabled && !this.muted) {
        this.tryPlayBgm();
      }
    }
    this.playRadioJingle();
    // On Talk FM, immediately kick off a live RJ talk segment; on music stations queue one gently
    if (station.id === 'talk_1078') {
      this.playTalkSegment(false);
    } else {
      this.stopTalkSegment(false);
      this.autoTalkCooldownSec = 26;
    }
    if (notify && this.onTrackChangeCb) {
      this.onTrackChangeCb(track, this.trackIndex);
    }
    if (notify && this.onRadioChangeCb) {
      this.onRadioChangeCb();
    }
    return station;
  }

  public nextRadioStation(notify = true): IndianFmStation {
    return this.selectRadioStation(this.stationIndex + 1, notify);
  }

  public prevRadioStation(notify = true): IndianFmStation {
    return this.selectRadioStation(this.stationIndex - 1, notify);
  }

  public playTalkSegment(notify = true): RadioTalkSegment {
    const station = this.getCurrentStation();
    const segs = station.talkSegments;
    const seg = segs[this.talkSegmentPos % segs.length];
    this.talkSegmentPos = (this.talkSegmentPos + 1) % segs.length;
    this.activeTalkSegment = seg;
    this.talkRemainingSec = seg.durationSec;
    this.autoTalkCooldownSec = station.id === 'talk_1078' ? seg.durationSec + 9 : 40;
    this.playRadioJingle();
    if (this.bgmAudio) {
      this.bgmAudio.volume = station.id === 'talk_1078' ? 0.11 : 0.14;
    }
    if (!this.muted && this.musicEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(`${station.name}, ${station.host}: ${seg.script}`);
        utter.rate = 1.04;
        utter.pitch = station.id === 'red_935' ? 1.15 : 0.96;
        utter.volume = 0.85;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore TTS restrictions in headless / sandbox browsers
      }
    }
    if (notify && this.onRadioChangeCb) {
      this.onRadioChangeCb();
    }
    return seg;
  }

  private stopTalkSegment(notify = true) {
    this.activeTalkSegment = null;
    this.talkRemainingSec = 0;
    if (this.bgmAudio) {
      this.bgmAudio.volume = 0.4;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    if (notify && this.onRadioChangeCb) {
      this.onRadioChangeCb();
    }
  }

  private resolveLocalizedIndianVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return null;
      const byEnIn = voices.find((v) => v.lang.toLowerCase() === 'en-in');
      if (byEnIn) return byEnIn;
      const byHiMr = voices.find((v) => {
        const l = v.lang.toLowerCase();
        return l === 'hi-in' || l === 'mr-in' || l.endsWith('-in');
      });
      if (byHiMr) return byHiMr;
      const byName = voices.find((v) =>
        /india|hindi|marathi|rishi|veena|neerja|prabhat|heera|ravi/i.test(v.name),
      );
      if (byName) return byName;
      return voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? voices[0] ?? null;
    } catch {
      return null;
    }
  }

  public playStreetSlangAudioSample(
    characterId: CharacterId,
    pattern: DialogueAudioSample['stingPattern'] = 'tactical_brass',
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const triggerDholHit = (offset: number, startFreq: number, endFreq: number, amp = 0.19) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + 0.11);
      g.gain.setValueAtTime(amp, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    };

    const triggerTablaTap = (offset: number, freq: number, amp = 0.085) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + offset + 0.07);
      g.gain.setValueAtTime(amp, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    };

    if (pattern === 'tapori_dhol') {
      // Energetic Nashik dhol double-hit + gully whistle swagger (Vinod vibe)
      triggerDholHit(0, 146, 54, 0.21);
      triggerDholHit(0.11, 168, 58, 0.18);
      triggerTablaTap(0.055, 980, 0.09);
      triggerTablaTap(0.19, 1180, 0.095);

      const whistle = ctx.createOscillator();
      const wGain = ctx.createGain();
      whistle.type = 'sine';
      whistle.frequency.setValueAtTime(1180, now + 0.08);
      whistle.frequency.exponentialRampToValueAtTime(1680, now + 0.18);
      whistle.frequency.exponentialRampToValueAtTime(1440, now + 0.27);
      wGain.gain.setValueAtTime(0.001, now + 0.08);
      wGain.gain.linearRampToValueAtTime(0.075, now + 0.11);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
      whistle.connect(wGain).connect(ctx.destination);
      whistle.start(now + 0.08);
      whistle.stop(now + 0.3);
      return;
    }

    if (pattern === 'whistle_hype') {
      // Bambaiyya two-tone street whistle + dholak snap
      triggerDholHit(0, 130, 50, 0.18);
      triggerTablaTap(0.14, 1080, 0.09);
      const freqs = characterId === 'rugved' ? [987.77, 1318.51] : [1174.66, 1567.98];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * 0.92, now + 0.03 + idx * 0.1);
        osc.frequency.exponentialRampToValueAtTime(f, now + 0.08 + idx * 0.1);
        g.gain.setValueAtTime(0.08, now + 0.03 + idx * 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16 + idx * 0.1);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + 0.03 + idx * 0.1);
        osc.stop(now + 0.17 + idx * 0.1);
      });
      return;
    }

    if (pattern === 'heat_siren_tap') {
      // High-tension dhol pulse + street synth alert for wanted-heat recruitments
      triggerDholHit(0, 136, 48, 0.2);
      triggerDholHit(0.13, 154, 52, 0.17);
      const stab = ctx.createOscillator();
      const sGain = ctx.createGain();
      stab.type = 'sawtooth';
      stab.frequency.setValueAtTime(characterId === 'rugved' ? 440 : 523.25, now + 0.04);
      stab.frequency.exponentialRampToValueAtTime(characterId === 'rugved' ? 587.33 : 698.46, now + 0.22);
      sGain.gain.setValueAtTime(0.06, now + 0.04);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      stab.connect(sGain).connect(ctx.destination);
      stab.start(now + 0.04);
      stab.stop(now + 0.25);
      return;
    }

    // Default 'tactical_brass' (Rugved signature): crisp dholak + warm Mumbai brass fifths
    triggerDholHit(0, 118, 46, 0.18);
    triggerTablaTap(0.09, 1320, 0.085);
    const notes = characterId === 'rugved' ? [329.63, 493.88, 659.25] : [349.23, 523.25, 698.46];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.02 + idx * 0.055);
      g.gain.setValueAtTime(0.085, now + 0.02 + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24 + idx * 0.055);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + 0.02 + idx * 0.055);
      osc.stop(now + 0.25 + idx * 0.055);
    });
  }

  public playLocalizedDialogueSample(sample: DialogueAudioSample) {
    if (this.muted) return;

    this.playStreetSlangAudioSample(sample.characterId, sample.stingPattern);

    if (this.dialogueDuckTimer !== null) {
      window.clearTimeout(this.dialogueDuckTimer);
      this.dialogueDuckTimer = null;
    }

    this.isSpeakingDialogueSample = true;
    if (this.bgmAudio && !this.activeTalkSegment) {
      this.bgmAudio.volume = 0.14;
    }

    const restoreVolume = () => {
      if (this.dialogueDuckTimer !== null) {
        window.clearTimeout(this.dialogueDuckTimer);
        this.dialogueDuckTimer = null;
      }
      this.isSpeakingDialogueSample = false;
      if (this.bgmAudio) {
        this.bgmAudio.volume = this.activeTalkSegment
          ? this.getCurrentStation().id === 'talk_1078'
            ? 0.11
            : 0.14
          : 0.4;
      }
    };

    const fallbackMs = Math.max(2600, Math.min(6200, sample.speechText.length * 64));
    this.dialogueDuckTimer = window.setTimeout(restoreVolume, fallbackMs);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(sample.speechText);
        const voice = this.resolveLocalizedIndianVoice();
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = 'en-IN';
        }
        utter.pitch = sample.voicePitch;
        utter.rate = sample.voiceRate;
        utter.volume = 0.92;
        utter.onend = restoreVolume;
        utter.onerror = restoreVolume;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore TTS restrictions in headless / sandbox browsers; Web Audio sample already played
      }
    }
  }

  public stopDialogueSample() {
    if (this.dialogueDuckTimer !== null) {
      window.clearTimeout(this.dialogueDuckTimer);
      this.dialogueDuckTimer = null;
    }
    if (this.isSpeakingDialogueSample) {
      this.isSpeakingDialogueSample = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    }
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.activeTalkSegment
        ? this.getCurrentStation().id === 'talk_1078'
          ? 0.11
          : 0.14
        : 0.4;
    }
  }

  public playRadioJingle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.08, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.17);
    });
  }

  public nextTrack(notify = true): MusicTrack {
    return this.advanceTrack(1, notify);
  }

  public prevTrack(notify = true): MusicTrack {
    return this.advanceTrack(-1, notify);
  }

  public selectTrack(index: number, notify = true): MusicTrack {
    const playlist = this.getPlaylist();
    const total = playlist.length;
    this.trackIndex = ((index % total) + total) % total;
    const pool = this.getStationTrackIndices();
    const posInStation = pool.indexOf(this.trackIndex);
    if (posInStation >= 0) {
      this.stationTrackPos = posInStation;
    }
    const track = playlist[this.trackIndex] ?? playlist[0];
    const audio = this.ensureBgmElement();
    if (audio) {
      audio.src = track.src;
      audio.currentTime = 0;
      if (this.shouldPlayBgm && this.musicEnabled && !this.muted) {
        this.tryPlayBgm();
      }
    }
    if (notify && this.onTrackChangeCb) {
      this.onTrackChangeCb(track, this.trackIndex);
    }
    if (notify && this.onRadioChangeCb) {
      this.onRadioChangeCb();
    }
    return track;
  }

  public playPlaylistIfEnabled() {
    this.shouldPlayBgm = true;
    if (this.musicEnabled && !this.muted) {
      this.tryPlayBgm();
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m && this.ctx) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
    }
    if (m) {
      this.stopTalkSegment(false);
      this.stopDialogueSample();
    }
    if (this.bgmAudio) {
      if (m || !this.musicEnabled || !this.shouldPlayBgm) {
        this.bgmAudio.pause();
      } else {
        this.tryPlayBgm();
      }
    }
  }

  public isMuted() {
    return this.muted;
  }

  public isMusicEnabled() {
    return this.musicEnabled;
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (!this.musicEnabled) {
      this.stopTalkSegment(false);
    }
    if (this.bgmAudio) {
      if (!this.musicEnabled || this.muted || !this.shouldPlayBgm) {
        this.bgmAudio.pause();
      } else {
        this.tryPlayBgm();
      }
    } else if (this.musicEnabled && !this.muted && this.shouldPlayBgm) {
      this.tryPlayBgm();
    }
    return this.musicEnabled;
  }

  public unlock() {
    this.ensureContext();
    this.ensureBgmElement();
  }

  public playGreet() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      g.gain.setValueAtTime(0.11, now + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.18);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.19);
    });
  }

  public updateMusic(dt: number, paused: boolean) {
    const active = !this.muted && this.musicEnabled && !paused;
    this.shouldPlayBgm = !paused;

    if (!active) {
      if (this.bgmAudio && !this.bgmAudio.paused) {
        this.bgmAudio.pause();
      }
      if (this.activeTalkSegment) {
        this.stopTalkSegment(false);
      }
      return;
    }

    if (this.activeTalkSegment) {
      this.talkRemainingSec -= dt;
      if (this.talkRemainingSec <= 0) {
        this.stopTalkSegment(true);
      }
    } else {
      this.autoTalkCooldownSec -= dt;
      if (this.autoTalkCooldownSec <= 0) {
        this.playTalkSegment(true);
      }
    }

    const audio = this.ensureBgmElement();
    if (!audio) return;

    if (audio.paused) {
      this.playRetryCooldown -= dt;
      if (this.playRetryCooldown <= 0) {
        this.playRetryCooldown = 1.0;
        this.tryPlayBgm();
      }
    } else {
      this.playRetryCooldown = 0;
    }
  }

  public playShot(weapon: WeaponId, powerScale = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (weapon === 'fists') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.11);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    const boost = Math.min(1.4, Math.max(1, powerScale));
    const dur = weapon === 'sniper' ? 0.28 : weapon === 'rifle' ? 0.14 : 0.12;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = weapon === 'sniper' ? 820 : weapon === 'rifle' ? 1320 : 1850;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime((weapon === 'sniper' ? 0.36 : weapon === 'rifle' ? 0.26 : 0.21) * boost, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);

    // Heavy weapon low-end barrel punch for rifle & sniper
    if (weapon === 'sniper' || weapon === 'rifle') {
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(weapon === 'sniper' ? 140 : 115, now);
      thump.frequency.exponentialRampToValueAtTime(36, now + (weapon === 'sniper' ? 0.18 : 0.09));
      thumpGain.gain.setValueAtTime((weapon === 'sniper' ? 0.28 : 0.14) * boost, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'sniper' ? 0.19 : 0.1));
      thump.connect(thumpGain).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + (weapon === 'sniper' ? 0.2 : 0.11));
    }
  }

  public playCash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.14, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.23);
    });
  }

  public playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.05);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Magazine release + slide rack double metallic transient
    [
      { t: 0, f1: 310, f2: 180, dur: 0.06 },
      { t: 0.24, f1: 680, f2: 960, dur: 0.07 },
      { t: 0.34, f1: 880, f2: 520, dur: 0.06 },
    ].forEach((step) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(step.f1, now + step.t);
      osc.frequency.exponentialRampToValueAtTime(step.f2, now + step.t + step.dur);
      g.gain.setValueAtTime(0.11, now + step.t);
      g.gain.exponentialRampToValueAtTime(0.001, now + step.t + step.dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + step.t);
      osc.stop(now + step.t + step.dur + 0.01);
    });
  }

  public playDryFire() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.03);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playSwipeCue() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.07);
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playImpact(intensity = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = Math.min(1.5, Math.max(0.25, intensity));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95 + scale * 32, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.14 + scale * 0.08);
    g.gain.setValueAtTime(0.14 + scale * 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15 + scale * 0.09);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16 + scale * 0.1);
  }

  public playExplosion(distance = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const atten = 1 / (1 + Math.pow(Math.max(0, distance) / 38, 1.4));
    if (atten < 0.05) return;

    const now = ctx.currentTime;
    // Sub-bass shockwave boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.62);
    subGain.gain.setValueAtTime(0.45 * atten, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.7);

    // Filtered blast roar noise
    const dur = 0.78;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.34));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.42 * atten, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  public playHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  public playTrainWhistle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [293.66, 369.99].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    });
  }

  public updateEngine(vehicle: VehicleType | null, speedRatio: number, dt: number, wantedStars: number) {
    if (this.muted || !this.ctx) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      return;
    }

    if (!this.engineOsc || !this.engineGain) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 380;
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    }

    const now = this.ctx.currentTime;
    if (!vehicle || vehicle === 'horse') {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    } else {
      const baseFreq =
        vehicle === 'helicopter' || vehicle === 'airplane'
          ? 36
          : vehicle === 'bus'
            ? 42
            : vehicle === 'submarine'
              ? 48
              : vehicle === 'bike'
                ? 82
                : 58;
      const targetFreq = baseFreq + Math.min(1.2, Math.abs(speedRatio)) * (vehicle === 'bike' ? 115 : 75);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.032 + Math.min(1, Math.abs(speedRatio)) * 0.04, now, 0.08);
    }

    // Subtle police siren pulse when wanted > 0
    if (wantedStars > 0) {
      this.sirenTimer += dt;
      if (this.sirenTimer > 1.4) {
        this.sirenTimer = 0;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.linearRampToValueAtTime(920, now + 0.35);
        osc.frequency.linearRampToValueAtTime(660, now + 0.7);
        g.gain.setValueAtTime(0.035, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.74);
      }
    }
  }

  public playRaceCountdown(isGo: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isGo ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.22);
    }
    g.gain.setValueAtTime(isGo ? 0.16 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.38 : 0.19));
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isGo ? 0.4 : 0.2));
  }

  public playCheckpoint() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 987.77].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.11, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.14);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.15);
    });
  }
}

export const gameAudio = new GameAudio();
