export type LanguageDirection = "ltr" | "rtl";

export type LanguageCode =
  | "en"
  | "as"
  | "bn"
  | "brx"
  | "doi"
  | "gu"
  | "hi"
  | "kn"
  | "ks"
  | "kok"
  | "mai"
  | "ml"
  | "mni"
  | "mr"
  | "ne"
  | "or"
  | "pa"
  | "sa"
  | "sat"
  | "sd"
  | "ta"
  | "te"
  | "ur";

export interface LanguageMeta {
  code: LanguageCode;
  englishName: string;
  nativeName: string;
  script: string;
  direction: LanguageDirection;
  bcp47: string;
  eighthSchedule: boolean;
  /**
   * Indicates whether typical modern browsers (e.g. Chromium/Android)
   * generally offer Web Speech Recognition for this BCP-47 tag.
   * Runtime checks still verify actual browser availability before enabling STT.
   */
  typicalWebSpeechSttSupport: "common" | "partial" | "rare";
  voiceFallbackNote: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  {
    code: "en",
    englishName: "English",
    nativeName: "English (India)",
    script: "Latin",
    direction: "ltr",
    bcp47: "en-IN",
    eighthSchedule: false,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported on most modern browsers via en-IN.",
  },
  {
    code: "hi",
    englishName: "Hindi",
    nativeName: "हिन्दी",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "hi-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (hi-IN).",
  },
  {
    code: "mr",
    englishName: "Marathi",
    nativeName: "मराठी",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "mr-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (mr-IN).",
  },
  {
    code: "ta",
    englishName: "Tamil",
    nativeName: "தமிழ்",
    script: "Tamil",
    direction: "ltr",
    bcp47: "ta-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (ta-IN).",
  },
  {
    code: "te",
    englishName: "Telugu",
    nativeName: "తెలుగు",
    script: "Telugu",
    direction: "ltr",
    bcp47: "te-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (te-IN).",
  },
  {
    code: "bn",
    englishName: "Bengali",
    nativeName: "বাংলা",
    script: "Bengali",
    direction: "ltr",
    bcp47: "bn-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (bn-IN).",
  },
  {
    code: "gu",
    englishName: "Gujarati",
    nativeName: "ગુજરાતી",
    script: "Gujarati",
    direction: "ltr",
    bcp47: "gu-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (gu-IN).",
  },
  {
    code: "kn",
    englishName: "Kannada",
    nativeName: "ಕನ್ನಡ",
    script: "Kannada",
    direction: "ltr",
    bcp47: "kn-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (kn-IN).",
  },
  {
    code: "ml",
    englishName: "Malayalam",
    nativeName: "മലയാളം",
    script: "Malayalam",
    direction: "ltr",
    bcp47: "ml-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "common",
    voiceFallbackNote: "Supported in Chrome & Android Web Speech (ml-IN).",
  },
  {
    code: "pa",
    englishName: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    script: "Gurmukhi",
    direction: "ltr",
    bcp47: "pa-Guru-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "partial",
    voiceFallbackNote: "Availability varies by browser and OS voice pack.",
  },
  {
    code: "ur",
    englishName: "Urdu",
    nativeName: "اردو",
    script: "Perso-Arabic",
    direction: "rtl",
    bcp47: "ur-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "partial",
    voiceFallbackNote: "RTL interface supported. Speech availability varies by OS.",
  },
  {
    code: "as",
    englishName: "Assamese",
    nativeName: "অসমীয়া",
    script: "Assamese",
    direction: "ltr",
    bcp47: "as-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; browser speech recognition may fall back to manual input.",
  },
  {
    code: "or",
    englishName: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    script: "Odia",
    direction: "ltr",
    bcp47: "or-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; browser speech recognition may fall back to manual input.",
  },
  {
    code: "ne",
    englishName: "Nepali",
    nativeName: "नेपाली",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "ne-NP",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "partial",
    voiceFallbackNote: "Availability varies by browser; manual search always active.",
  },
  {
    code: "kok",
    englishName: "Konkani",
    nativeName: "कोंकणी",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "kok-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; browser speech often unavailable — manual text supported.",
  },
  {
    code: "mai",
    englishName: "Maithili",
    nativeName: "मैथिली",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "mai-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; browser speech often unavailable — manual text supported.",
  },
  {
    code: "doi",
    englishName: "Dogri",
    nativeName: "डोगरी",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "doi-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; browser speech often unavailable — manual text supported.",
  },
  {
    code: "brx",
    englishName: "Bodo",
    nativeName: "बड़ो",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "brx-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; browser speech often unavailable — manual text supported.",
  },
  {
    code: "sa",
    englishName: "Sanskrit",
    nativeName: "संस्कृतम्",
    script: "Devanagari",
    direction: "ltr",
    bcp47: "sa-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; browser speech often unavailable — manual text supported.",
  },
  {
    code: "mni",
    englishName: "Manipuri (Meitei)",
    nativeName: "ꯃꯩꯇꯩꯂꯣꯟ",
    script: "Meetei Mayek",
    direction: "ltr",
    bcp47: "mni-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; standard browsers rarely include Meitei speech.",
  },
  {
    code: "sat",
    englishName: "Santali",
    nativeName: "ᱥᱟᱱᱛᱟᱲᱤ",
    script: "Ol Chiki",
    direction: "ltr",
    bcp47: "sat-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "Full UI translated; standard browsers rarely include Santali speech.",
  },
  {
    code: "ks",
    englishName: "Kashmiri",
    nativeName: "کٲشُر",
    script: "Perso-Arabic",
    direction: "rtl",
    bcp47: "ks-Arab-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "RTL interface supported; standard browsers rarely include Kashmiri speech.",
  },
  {
    code: "sd",
    englishName: "Sindhi",
    nativeName: "سنڌي",
    script: "Arabic",
    direction: "rtl",
    bcp47: "sd-Arab-IN",
    eighthSchedule: true,
    typicalWebSpeechSttSupport: "rare",
    voiceFallbackNote: "RTL interface supported; standard browsers rarely include Sindhi speech.",
  },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l])
) as Record<LanguageCode, LanguageMeta>;

export function getLanguageMeta(code: string): LanguageMeta {
  return LANGUAGE_MAP[code as LanguageCode] ?? LANGUAGE_MAP.en;
}
