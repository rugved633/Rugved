import { CharacterId, WeaponId } from './types';

export type RecruitStingPattern =
  | 'tactical_brass'
  | 'tapori_dhol'
  | 'whistle_hype'
  | 'heat_siren_tap';

export type RecruitDialogueContext = 'general' | 'wanted' | 'armed' | 'squad_elite';

export interface RecruitDialogueTemplate {
  id: string;
  characterId: CharacterId;
  context: RecruitDialogueContext;
  slangTag: string;
  protagonistCue: string;
  recruitReply: string;
  speechText: string;
  voicePitch: number;
  voiceRate: number;
  stingPattern: RecruitStingPattern;
}

export interface ResolvedRecruitDialogue {
  id: string;
  characterId: CharacterId;
  slangTag: string;
  protagonistCue: string;
  recruitReply: string;
  speechText: string;
  voicePitch: number;
  voiceRate: number;
  stingPattern: RecruitStingPattern;
}

const RUGVED_RECRUIT_LINES: RecruitDialogueTemplate[] = [
  {
    id: 'rugved_general_1',
    characterId: 'rugved',
    context: 'general',
    slangTag: 'Bambaiyya Tactician',
    protagonistCue: 'Rugved: "Aey bhai, Syndicate mein chalega? Sharp cover chahiye."',
    recruitReply:
      'Arre Rugved Bhai! Ekdum solid scene — main tere left flank pe tight khada hoon, game bajaa denge!',
    speechText:
      'Arrey Rugved Bhai! Ekdum solid scene, main tere left flank pe tight khada hoon, game bajaa denge!',
    voicePitch: 0.92,
    voiceRate: 1.0,
    stingPattern: 'tactical_brass',
  },
  {
    id: 'rugved_general_2',
    characterId: 'rugved',
    context: 'general',
    slangTag: 'Mumbai Syndicate',
    protagonistCue: 'Rugved: "Scene sort karna hai, bantai — squad join karega?"',
    recruitReply:
      'Bantai, Rugved Boss ka bulava aaya toh no tension! Rifle ready, scope set — aaj {district} apna!',
    speechText:
      'Bantai, Rugved Boss ka bulava aaya toh no tension! Rifle ready, scope set, aaj {district} apna!',
    voicePitch: 0.9,
    voiceRate: 1.02,
    stingPattern: 'whistle_hype',
  },
  {
    id: 'rugved_general_3',
    characterId: 'rugved',
    context: 'general',
    slangTag: 'Gully Mastermind',
    protagonistCue: 'Rugved: "Aaj bada kaam nikaalne ka hai — saath chal!"',
    recruitReply:
      'Kya bolti public! Rugved Bhai ke saath Syndicate mein entry pakki — bol kisko checkmate karna hai!',
    speechText:
      'Kya bolti public! Rugved Bhai ke saath Syndicate mein entry pakki, bol kisko checkmate karna hai!',
    voicePitch: 0.94,
    voiceRate: 1.01,
    stingPattern: 'tactical_brass',
  },
  {
    id: 'rugved_armed_1',
    characterId: 'rugved',
    context: 'armed',
    slangTag: 'Tactical Backup',
    protagonistCue: 'Rugved: "Asla nikla hai — full tight backup de!"',
    recruitReply:
      'Full tight bandobast, Rugved Sir! Magazine load hai, {district} mein koi hila bhi nahi payega!',
    speechText:
      'Full tight bandobast, Rugved Sir! Magazine load hai, {district} mein koi hila bhi nahi payega!',
    voicePitch: 0.89,
    voiceRate: 1.03,
    stingPattern: 'tactical_brass',
  },
  {
    id: 'rugved_wanted_1',
    characterId: 'rugved',
    context: 'wanted',
    slangTag: 'Escape Protocol',
    protagonistCue: 'Rugved: "Maamu log peeche pade hain — cover fire de!"',
    recruitReply:
      'Tension mat le Rugved Bhai! Maamu log ko dhool chata denge — gaadi nikaal, apun side seat pe ready!',
    speechText:
      'Tension mat le Rugved Bhai! Maamu log ko dhool chata denge, gaadi nikaal, apun side seat pe ready!',
    voicePitch: 0.91,
    voiceRate: 1.05,
    stingPattern: 'heat_siren_tap',
  },
  {
    id: 'rugved_squad_elite',
    characterId: 'rugved',
    context: 'squad_elite',
    slangTag: 'Penthouse Crew',
    protagonistCue: 'Rugved: "Crew slot khali hai, bhai — system mein aa!"',
    recruitReply:
      'Ekdum royal call, Rugved Boss! {district} se Skyline tak ab sirf apna hi raaj chalega!',
    speechText:
      'Ekdum royal call, Rugved Boss! {district} se Skyline tak ab sirf apna hi raaj chalega!',
    voicePitch: 0.93,
    voiceRate: 1.0,
    stingPattern: 'whistle_hype',
  },
];

const VINOD_RECRUIT_LINES: RecruitDialogueTemplate[] = [
  {
    id: 'vinod_general_1',
    characterId: 'vinod',
    context: 'general',
    slangTag: 'Konkan Tapori',
    protagonistCue: 'Vinod: "Aey bantai, aaj bhidu banega kya? Full dhamaka!"',
    recruitReply:
      'Aey Vinod Bhau! Ekdum kadak scene — chal bhidte hain, aaj saamne wale ki vaat lagaa denge!',
    speechText:
      'Aey Vinod Bhau! Ekdum kadak scene, chal bhidte hain, aaj saamne wale ki vaat lagaa denge!',
    voicePitch: 1.07,
    voiceRate: 1.08,
    stingPattern: 'tapori_dhol',
  },
  {
    id: 'vinod_general_2',
    characterId: 'vinod',
    context: 'general',
    slangTag: 'Gully Enforcer',
    protagonistCue: 'Vinod: "Sadak pe raada karne ka hai — chal saath!"',
    recruitReply:
      'Vinod Bhai bole toh full jhatka! Khopcha ho ya {district} chase, apun tere saath chipak ke chalega!',
    speechText:
      'Vinod Bhai bole toh full jhatka! Khopcha ho ya {district} chase, apun tere saath chipak ke chalega!',
    voicePitch: 1.05,
    voiceRate: 1.07,
    stingPattern: 'whistle_hype',
  },
  {
    id: 'vinod_general_3',
    characterId: 'vinod',
    context: 'general',
    slangTag: 'Dadar Street Heat',
    protagonistCue: 'Vinod: "Tera bhai bula raha hai — patli gali pakad mat!"',
    recruitReply:
      'Bantai, Vinod Dada ke squad mein full power entry! Loha garam hai, bol kidhar tod-phod karni hai!',
    speechText:
      'Bantai, Vinod Dada ke squad mein full power entry! Loha garam hai, bol kidhar tod phod karni hai!',
    voicePitch: 1.09,
    voiceRate: 1.09,
    stingPattern: 'tapori_dhol',
  },
  {
    id: 'vinod_armed_1',
    characterId: 'vinod',
    context: 'armed',
    slangTag: 'Full Tadipaar Vibe',
    protagonistCue: 'Vinod: "Hathiyaar nikal gaya hai — aag laga de!"',
    recruitReply:
      'Arre Vinod Bhau, dil jeet liya! {district} ki sadak pe aaj raat sirf apna hi danka bajega!',
    speechText:
      'Arrey Vinod Bhau, dil jeet liya! {district} ki sadak pe aaj raat sirf apna hi danka bajega!',
    voicePitch: 1.06,
    voiceRate: 1.08,
    stingPattern: 'tapori_dhol',
  },
  {
    id: 'vinod_wanted_1',
    characterId: 'vinod',
    context: 'wanted',
    slangTag: 'Tapori Escape',
    protagonistCue: 'Vinod: "Pandu log sar pe hain — bhaag nahi, bhid ja!"',
    recruitReply:
      'Pandu logon ki aisi ki taisi, Vinod Bhai! Full speed mein bhaga gaadi, apun peeche se dhoom machayega!',
    speechText:
      'Pandu logon ki aisi ki taisi, Vinod Bhai! Full speed mein bhaga gaadi, apun peeche se dhoom machayega!',
    voicePitch: 1.1,
    voiceRate: 1.1,
    stingPattern: 'heat_siren_tap',
  },
  {
    id: 'vinod_squad_elite',
    characterId: 'vinod',
    context: 'squad_elite',
    slangTag: 'Konkan Muscle',
    protagonistCue: 'Vinod: "Bantai log ikattha ho rahe hain — aaja line pe!"',
    recruitReply:
      'Apun ke Vinod Dada zindabad! Koi bhi rival aaye {district} mein, ek hi mukke mein hawa nikaal denge!',
    speechText:
      'Apun ke Vinod Dada zindabad! Koi bhi rival aaye {district} mein, ek hi mukke mein hawa nikaal denge!',
    voicePitch: 1.08,
    voiceRate: 1.06,
    stingPattern: 'tapori_dhol',
  },
];

function compactDistrictName(districtLabel: string): string {
  const cleaned = districtLabel.trim();
  if (!cleaned) return 'Mumbai';
  if (cleaned.includes('Downtown')) return 'Downtown';
  if (cleaned.includes('Cyber')) return 'BKC';
  if (cleaned.includes('Juhu')) return 'Juhu Strip';
  if (cleaned.includes('Harbor')) return 'Worli Docks';
  if (cleaned.includes('Konkan')) return 'Konkan';
  if (cleaned.includes('Neon')) return 'Neon City';
  if (cleaned.includes('West End')) return 'Film City';
  if (cleaned.includes('Airport')) return 'Airport Strip';
  if (cleaned.includes('Railway')) return 'Central Junction';
  if (cleaned.includes('Military')) return 'Fortress Strip';
  if (cleaned.includes('Island')) return 'Mafia Island';
  return cleaned;
}

export function pickDynamicRecruitDialogue(params: {
  characterId: CharacterId;
  districtLabel: string;
  wantedStars: number;
  weaponId: WeaponId;
  squadIndex: number;
  recentLineIds: string[];
}): ResolvedRecruitDialogue {
  const pool =
    params.characterId === 'rugved' ? RUGVED_RECRUIT_LINES : VINOD_RECRUIT_LINES;

  const preferredContexts: RecruitDialogueContext[] = [];
  if (params.wantedStars >= 1) {
    preferredContexts.push('wanted');
  }
  if (params.weaponId !== 'fists') {
    preferredContexts.push('armed');
  }
  if (params.squadIndex >= 2) {
    preferredContexts.push('squad_elite');
  }
  preferredContexts.push('general');

  // Prefer context-matching lines not recently heard; fall back gracefully
  let candidates = pool.filter(
    (line) =>
      preferredContexts.includes(line.context) &&
      !params.recentLineIds.includes(line.id),
  );

  if (candidates.length === 0) {
    candidates = pool.filter((line) => !params.recentLineIds.includes(line.id));
  }
  if (candidates.length === 0) {
    candidates = pool;
  }

  // Prioritize context-specific line first when available (e.g. wanted/armed)
  const prioritized =
    preferredContexts[0] !== 'general'
      ? candidates.filter((c) => c.context === preferredContexts[0])
      : [];
  const selectionPool = prioritized.length > 0 ? prioritized : candidates;
  const chosen =
    selectionPool[Math.floor(Math.random() * selectionPool.length)] ?? pool[0];

  const districtShort = compactDistrictName(params.districtLabel);
  const replaceDistrict = (txt: string) => txt.replace(/\{district\}/g, districtShort);

  return {
    id: chosen.id,
    characterId: chosen.characterId,
    slangTag: chosen.slangTag,
    protagonistCue: replaceDistrict(chosen.protagonistCue),
    recruitReply: replaceDistrict(chosen.recruitReply),
    speechText: replaceDistrict(chosen.speechText),
    voicePitch: chosen.voicePitch,
    voiceRate: chosen.voiceRate,
    stingPattern: chosen.stingPattern,
  };
}
