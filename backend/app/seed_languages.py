from sqlalchemy.orm import Session
from app.models import SupportedLanguage

LANGUAGES_SEED = [
    ("en", "English", "English (India)", "Latin", "ltr", "en-IN", False, "common", "Supported on most modern browsers via en-IN."),
    ("as", "Assamese", "অসমীয়া", "Assamese", "ltr", "as-IN", True, "rare", "Full UI translated; browser speech recognition may fall back to manual input."),
    ("bn", "Bengali", "বাংলা", "Bengali", "ltr", "bn-IN", True, "common", "Supported in Chrome & Android Web Speech (bn-IN)."),
    ("brx", "Bodo", "बड़ो", "Devanagari", "ltr", "brx-IN", True, "rare", "Full UI translated; browser speech often unavailable — manual text supported."),
    ("doi", "Dogri", "डोगरी", "Devanagari", "ltr", "doi-IN", True, "rare", "Full UI translated; browser speech often unavailable — manual text supported."),
    ("gu", "Gujarati", "ગુજરાતી", "Gujarati", "ltr", "gu-IN", True, "common", "Supported in Chrome & Android Web Speech (gu-IN)."),
    ("hi", "Hindi", "हिन्दी", "Devanagari", "ltr", "hi-IN", True, "common", "Supported in Chrome & Android Web Speech (hi-IN)."),
    ("kn", "Kannada", "ಕನ್ನಡ", "Kannada", "ltr", "kn-IN", True, "common", "Supported in Chrome & Android Web Speech (kn-IN)."),
    ("ks", "Kashmiri", "کٲشُر", "Perso-Arabic", "rtl", "ks-Arab-IN", True, "rare", "RTL interface supported; standard browsers rarely include Kashmiri speech."),
    ("kok", "Konkani", "कोंकणी", "Devanagari", "ltr", "kok-IN", True, "rare", "Full UI translated; browser speech often unavailable — manual text supported."),
    ("mai", "Maithili", "मैथिली", "Devanagari", "ltr", "mai-IN", True, "rare", "Full UI translated; browser speech often unavailable — manual text supported."),
    ("ml", "Malayalam", "മലയാളം", "Malayalam", "ltr", "ml-IN", True, "common", "Supported in Chrome & Android Web Speech (ml-IN)."),
    ("mni", "Manipuri (Meitei)", "ꯃꯩꯇꯩꯂꯣꯟ", "Meetei Mayek", "ltr", "mni-IN", True, "rare", "Full UI translated; standard browsers rarely include Meitei speech."),
    ("mr", "Marathi", "मराठी", "Devanagari", "ltr", "mr-IN", True, "common", "Supported in Chrome & Android Web Speech (mr-IN)."),
    ("ne", "Nepali", "नेपाली", "Devanagari", "ltr", "ne-NP", True, "partial", "Availability varies by browser; manual search always active."),
    ("or", "Odia", "ଓଡ଼ିଆ", "Odia", "ltr", "or-IN", True, "rare", "Full UI translated; browser speech recognition may fall back to manual input."),
    ("pa", "Punjabi", "ਪੰਜਾਬੀ", "Gurmukhi", "ltr", "pa-Guru-IN", True, "partial", "Availability varies by browser and OS voice pack."),
    ("sa", "Sanskrit", "संस्कृतम्", "Devanagari", "ltr", "sa-IN", True, "rare", "Full UI translated; browser speech often unavailable — manual text supported."),
    ("sat", "Santali", "ᱥᱟᱱᱛᱟᱲᱤ", "Ol Chiki", "ltr", "sat-IN", True, "rare", "Full UI translated; standard browsers rarely include Santali speech."),
    ("sd", "Sindhi", "سنڌي", "Arabic", "rtl", "sd-Arab-IN", True, "rare", "RTL interface supported; standard browsers rarely include Sindhi speech."),
    ("ta", "Tamil", "தமிழ்", "Tamil", "ltr", "ta-IN", True, "common", "Supported in Chrome & Android Web Speech (ta-IN)."),
    ("te", "Telugu", "తెలుగు", "Telugu", "ltr", "te-IN", True, "common", "Supported in Chrome & Android Web Speech (te-IN)."),
    ("ur", "Urdu", "اردو", "Perso-Arabic", "rtl", "ur-IN", True, "partial", "RTL interface supported. Speech availability varies by OS."),
]


def seed_supported_languages(db: Session) -> None:
    existing = {row.code for row in db.query(SupportedLanguage.code).all()}
    for item in LANGUAGES_SEED:
        code, english_name, native_name, script, direction, bcp47, eighth, stt, note = item
        if code not in existing:
            db.add(
                SupportedLanguage(
                    code=code,
                    english_name=english_name,
                    native_name=native_name,
                    script=script,
                    direction=direction,
                    bcp47=bcp47,
                    eighth_schedule=eighth,
                    typical_web_speech_stt=stt,
                    voice_fallback_note=note,
                )
            )
    db.commit()
