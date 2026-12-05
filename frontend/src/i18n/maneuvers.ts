import { LanguageCode } from "./languages";
import { RouteStep } from "@/lib/types";

interface ManeuverStrings {
  depart: string;
  arrive: string;
  straight: string;
  left: string;
  right: string;
  slightLeft: string;
  slightRight: string;
  sharpLeft: string;
  sharpRight: string;
  uturn: string;
  roundabout: string; // supports {exit}
  ontoRoad: string;   // supports {instruction} and {road}
  onRoad: string;     // supports {instruction} and {road}
}

const MANEUVER_MAP: Record<LanguageCode, ManeuverStrings> = {
  en: {
    depart: "Start",
    arrive: "You have arrived at your destination",
    straight: "Continue straight",
    left: "Turn left",
    right: "Turn right",
    slightLeft: "Keep slight left",
    slightRight: "Keep slight right",
    sharpLeft: "Turn sharp left",
    sharpRight: "Turn sharp right",
    uturn: "Make a U-turn",
    roundabout: "At the roundabout, take exit {exit}",
    ontoRoad: "{instruction} onto {road}",
    onRoad: "{instruction} on {road}",
  },
  hi: {
    depart: "यात्रा शुरू करें",
    arrive: "आप अपने गंतव्य पर पहुँच गए हैं",
    straight: "सीधे आगे बढ़ें",
    left: "बाएँ मुड़ें",
    right: "दाएँ मुड़ें",
    slightLeft: "हल्का बाएँ रहें",
    slightRight: "हल्का दाएँ रहें",
    sharpLeft: "तेज़ बाएँ मुड़ें",
    sharpRight: "तेज़ दाएँ मुड़ें",
    uturn: "यू-टर्न लें",
    roundabout: "गोल चक्कर से {exit} निकास लें",
    ontoRoad: "{road} पर {instruction}",
    onRoad: "{road} से {instruction}",
  },
  mr: {
    depart: "प्रवास सुरू करा",
    arrive: "तुम्ही तुमच्या गंतव्यस्थानी पोहोचला आहात",
    straight: "सरळ पुढे जा",
    left: "डावीकडे वळा",
    right: "उजवीकडे वळा",
    slightLeft: "किंचित डावीकडे रहा",
    slightRight: "किंचित उजवीकडे रहा",
    sharpLeft: "तीव्र डावीकडे वळा",
    sharpRight: "तीव्र उजवीकडे वळा",
    uturn: "यू-टर्न घ्या",
    roundabout: "गोल चौकातून {exit} बाहेर पडा",
    ontoRoad: "{road} वर {instruction}",
    onRoad: "{road} ने {instruction}",
  },
  ta: {
    depart: "பயணத்தைத் தொடங்குங்கள்",
    arrive: "நீங்கள் உங்கள் சேருமிடத்தை அடைந்துவிட்டீர்கள்",
    straight: "நேராகச் செல்லுங்கள்",
    left: "இடதுபுறம் திரும்பவும்",
    right: "வலதுபுறம் திரும்பவும்",
    slightLeft: "சற்று இடதுபுறம் செல்லவும்",
    slightRight: "சற்று வலதுபுறம் செல்லவும்",
    sharpLeft: "கூர்மையாக இடதுபுறம் திரும்பவும்",
    sharpRight: "கூர்மையாக வலதுபுறம் திரும்பவும்",
    uturn: "யூ-டர்ன் எடுக்கவும்",
    roundabout: "ரவுண்டானாவில் {exit} வழியாக வெளியேறவும்",
    ontoRoad: "{road} சாலையில் {instruction}",
    onRoad: "{road} வழியாக {instruction}",
  },
  te: {
    depart: "ప్రయాణం ప్రారంభించండి",
    arrive: "మీరు మీ గమ్యస్థానానికి చేరుకున్నారు",
    straight: "నేరుగా ముందుకు వెళ్ళండి",
    left: "ఎడమవైపు తిరగండి",
    right: "కుడివైపు తిరగండి",
    slightLeft: "కొద్దిగా ఎడమవైపు ఉండండి",
    slightRight: "కొద్దిగా కుడివైపు ఉండండి",
    sharpLeft: "ఎడమవైపు పూర్తిగా తిరగండి",
    sharpRight: "కుడివైపు పూర్తిగా తిరగండి",
    uturn: "యూ-టర్న్ తీసుకోండి",
    roundabout: "రౌండ్‌అబౌట్ వద్ద {exit} ఎగ్జిట్ తీసుకోండి",
    ontoRoad: "{road} పై {instruction}",
    onRoad: "{road} లో {instruction}",
  },
  bn: {
    depart: "যাত্রা শুরু করুন",
    arrive: "আপনি আপনার গন্তব্যে পৌঁছে গেছেন",
    straight: "সোজা এগিয়ে যান",
    left: "বাঁ দিকে ঘুরুন",
    right: "ডান দিকে ঘুরুন",
    slightLeft: "সামান্য বাঁ দিকে থাকুন",
    slightRight: "সামান্য ডান দিকে থাকুন",
    sharpLeft: "তীক্ষ্ণভাবে বাঁ দিকে ঘুরুন",
    sharpRight: "তীক্ষ্ণভাবে ডান দিকে ঘুরুন",
    uturn: "ইউ-টার্ন নিন",
    roundabout: "গোলচত্বরে {exit} নম্বর রাস্তা নিন",
    ontoRoad: "{road}-এ {instruction}",
    onRoad: "{road} ধরে {instruction}",
  },
  gu: {
    depart: "મુસાફરી શરૂ કરો",
    arrive: "તમે તમારા ગંતવ્ય સ્થાન પર પહોંચી ગયા છો",
    straight: "સીધા આગળ વધો",
    left: "ડાબે વળો",
    right: "જમણે વળો",
    slightLeft: "થોડા ડાબે રહો",
    slightRight: "થોડા જમણે રહો",
    sharpLeft: "તીવ્ર ડાબે વળો",
    sharpRight: "તીવ્ર જમણે વળો",
    uturn: "યુ-ટર્ન લો",
    roundabout: "ગોળ ચક્કરથી {exit} નંબરનો રસ્તો લો",
    ontoRoad: "{road} પર {instruction}",
    onRoad: "{road} થી {instruction}",
  },
  kn: {
    depart: "ಪ್ರಯಾಣ ಪ್ರಾರಂಭಿಸಿ",
    arrive: "ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪಿದ್ದೀರಿ",
    straight: "ನೇರವಾಗಿ ಮುಂದೆ ಹೋಗಿ",
    left: "ಎಡಕ್ಕೆ ತಿರುಗಿ",
    right: "ಬಲಕ್ಕೆ ತಿರುಗಿ",
    slightLeft: "ಸ್ವಲ್ಪ ಎಡಕ್ಕೆ ಇರಿ",
    slightRight: "ಸ್ವಲ್ಪ ಬಲಕ್ಕೆ ಇರಿ",
    sharpLeft: "ತೀವ್ರವಾಗಿ ಎಡಕ್ಕೆ ತಿರುಗಿ",
    sharpRight: "ತೀವ್ರವಾಗಿ ಬಲಕ್ಕೆ ತಿರುಗಿ",
    uturn: "ಯು-ಟರ್ನ್ ತೆಗೆದುಕೊಳ್ಳಿ",
    roundabout: "ವೃತ್ತದಲ್ಲಿ {exit} ನಿರ್ಗಮನ ತೆಗೆದುಕೊಳ್ಳಿ",
    ontoRoad: "{road} ರಸ್ತೆಗೆ {instruction}",
    onRoad: "{road} ಮೂಲಕ {instruction}",
  },
  ml: {
    depart: "യാത്ര തുടങ്ങുക",
    arrive: "നിങ്ങൾ ലക്ഷ്യസ്ഥാനത്ത് എത്തിയിരിക്കുന്നു",
    straight: "നേരെ മുന്നോട്ട് പോകുക",
    left: "ഇടത്തോട്ട് തിരിയുക",
    right: "വലത്തോട്ട് തിരിയുക",
    slightLeft: "ചെറുതായി ഇടത്തോട്ട് മാറുക",
    slightRight: "ചെറുതായി വലത്തോട്ട് മാറുക",
    sharpLeft: "കുത്തനെ ഇടത്തോട്ട് തിരിയുക",
    sharpRight: "കുത്തനെ വലത്തോട്ട് തിരിയുക",
    uturn: "യു-ടേൺ എടുക്കുക",
    roundabout: "റൗണ്ടബൗട്ടിൽ {exit} എക്സിറ്റ് എടുക്കുക",
    ontoRoad: "{road} വഴി {instruction}",
    onRoad: "{road}-ൽ {instruction}",
  },
  pa: {
    depart: "ਯਾਤਰਾ ਸ਼ੁਰੂ ਕਰੋ",
    arrive: "ਤੁਸੀਂ ਆਪਣੀ ਮੰਜ਼ਿਲ ਤੇ ਪਹੁੰਚ ਗਏ ਹੋ",
    straight: "ਸਿੱਧੇ ਅੱਗੇ ਵਧੋ",
    left: "ਖੱਬੇ ਮੁੜੋ",
    right: "ਸੱਜੇ ਮੁੜੋ",
    slightLeft: "ਹਲਕਾ ਖੱਬੇ ਰਹੋ",
    slightRight: "ਹਲਕਾ ਸੱਜੇ ਰਹੋ",
    sharpLeft: "ਤੇਜ਼ ਖੱਬੇ ਮੁੜੋ",
    sharpRight: "ਤੇਜ਼ ਸੱਜੇ ਮੁੜੋ",
    uturn: "ਯੂ-ਟਰਨ ਲਓ",
    roundabout: "ਗੋਲ ਚੱਕਰ ਤੋਂ {exit} ਨਿਕਾਸ ਲਓ",
    ontoRoad: "{road} ਤੇ {instruction}",
    onRoad: "{road} ਰਾਹੀਂ {instruction}",
  },
  ur: {
    depart: "سفر شروع کریں",
    arrive: "آپ اپنی منزل پر پہنچ گئے ہیں",
    straight: "سیدھے آگے بڑھیں",
    left: "بائیں مڑیں",
    right: "دائیں مڑیں",
    slightLeft: "تھوڑا بائیں رہیں",
    slightRight: "تھوڑا دائیں رہیں",
    sharpLeft: "تیزی سے بائیں مڑیں",
    sharpRight: "تیزی سے دائیں مڑیں",
    uturn: "یو ٹرن لیں",
    roundabout: "گول چکر سے ایگزٹ {exit} لیں",
    ontoRoad: "{road} پر {instruction}",
    onRoad: "{road} سے {instruction}",
  },
  as: {
    depart: "যাত্ৰা আৰম্ভ কৰক",
    arrive: "আপুনি গন্তব্যস্থানত উপস্থিত হৈছে",
    straight: "পোনে পোনে আগবাঢ়ক",
    left: "বাওঁফালে ঘূৰক",
    right: "সোঁফালে ঘূৰক",
    slightLeft: "অলপ বাওঁফালে থাকক",
    slightRight: "অলপ সোঁফালে থাকক",
    sharpLeft: "তীক্ষ্ণভাৱে বাওঁফালে ঘূৰক",
    sharpRight: "তীক্ষ্ণভাৱে সোঁফালে ঘূৰক",
    uturn: "ইউ-টাৰ্ণ লওক",
    roundabout: "চক্ৰত {exit} নং পথেৰে ওলাওক",
    ontoRoad: "{road}-ত {instruction}",
    onRoad: "{road} দি {instruction}",
  },
  or: {
    depart: "ଯାତ୍ରା ଆରମ୍ଭ କରନ୍ତୁ",
    arrive: "ଆପଣ ଗନ୍ତବ୍ୟସ୍ଥଳରେ ପହଞ୍ଚିଗଲେ",
    straight: "ସିଧା ଆଗକୁ ଯାଆନ୍ତୁ",
    left: "ବାମକୁ ବୁଲନ୍ତୁ",
    right: "ଡାହାଣକୁ ବୁଲନ୍ତୁ",
    slightLeft: "ସାମାନ୍ୟ ବାମରେ ରୁହନ୍ତୁ",
    slightRight: "ସାମାନ୍ୟ ଡାହାଣରେ ରୁହନ୍ତୁ",
    sharpLeft: "ତୀବ୍ର ବାମକୁ ବୁଲନ୍ତୁ",
    sharpRight: "ତୀବ୍ର ଡାହାଣକୁ ବୁଲନ୍ତୁ",
    uturn: "ୟୁ-ଟର୍ଣ୍ଣ ନିଅନ୍ତୁ",
    roundabout: "ଗୋଲେଇ ଛକରୁ {exit} ବାଟ ନିଅନ୍ତୁ",
    ontoRoad: "{road} ରେ {instruction}",
    onRoad: "{road} ଦେଇ {instruction}",
  },
  ne: {
    depart: "यात्रा सुरु गर्नुहोस्",
    arrive: "तपाईं आफ्नो गन्तव्यमा पुग्नुभएको छ",
    straight: "सिधा अगाडि जानुहोस्",
    left: "बायाँ मोडिनुहोस्",
    right: "दायाँ मोडिनुहोस्",
    slightLeft: "थोरै बायाँ रहनुहोस्",
    slightRight: "थोरै दायाँ रहनुहोस्",
    sharpLeft: "तीव्र बायाँ मोडिनुहोस्",
    sharpRight: "तीव्र दायाँ मोडिनुहोस्",
    uturn: "यु-टर्न लिनुहोस्",
    roundabout: "गोलचक्करबाट {exit} निकास लिनुहोस्",
    ontoRoad: "{road} मा {instruction}",
    onRoad: "{road} बाट {instruction}",
  },
  kok: {
    depart: "प्रवास सुरू करात",
    arrive: "तुमी तुमच्या ठिकाणार पावलात",
    straight: "सरळ फुडें वचात",
    left: "दाव्याक वळात",
    right: "उजव्याक वळात",
    slightLeft: "थोडे दाव्याक रावात",
    slightRight: "थोडे उजव्याक रावात",
    sharpLeft: "तिख दाव्याक वळात",
    sharpRight: "तिख उजव्याक वळात",
    uturn: "यू-टर्न घेयात",
    roundabout: "सर्कलांतल्यान {exit} भायर पडात",
    ontoRoad: "{road} चेर {instruction}",
    onRoad: "{road} वयल्यान {instruction}",
  },
  mai: {
    depart: "यात्रा शुरू करू",
    arrive: "अहाँ अपन गंतव्य पर पहुँचि गेलहुँ",
    straight: "सोझ आगाँ बढ़ू",
    left: "बामाँ मुड़ू",
    right: "दहिना मुड़ू",
    slightLeft: "कनिक बामाँ रहू",
    slightRight: "कनिक दहिना रहू",
    sharpLeft: "तेज बामाँ मुड़ू",
    sharpRight: "तेज दहिना मुड़ू",
    uturn: "यू-टर्न लिअ",
    roundabout: "गोल चक्कर सँ {exit} रास्ता लिअ",
    ontoRoad: "{road} पर {instruction}",
    onRoad: "{road} सँ {instruction}",
  },
  doi: {
    depart: "सफर शुरू करो",
    arrive: "तुस अपनी मन्जल पर पुज्जी गेओ",
    straight: "सिद्धे अग्गें बधो",
    left: "खब्बे मुड़ो",
    right: "सज्जे मुड़ो",
    slightLeft: "थोड़ा खब्बे रौह्‌ओ",
    slightRight: "थोड़ा सज्जे रौह्‌ओ",
    sharpLeft: "तेज़ खब्बे मुड़ो",
    sharpRight: "तेज़ सज्जे मुड़ो",
    uturn: "यू-टर्न लैओ",
    roundabout: "गोल चक्कर थमां {exit} रस्ता लैओ",
    ontoRoad: "{road} पर {instruction}",
    onRoad: "{road} कन्नै {instruction}",
  },
  brx: {
    depart: "दावबा जागाय",
    arrive: "नोंथां गोजोन जायगायाव सौहैबाय",
    straight: "गोजों सिगां थां",
    left: "आगसिथिं फिराय",
    right: "आगदाथिं फिराय",
    slightLeft: "एसे आगसिथिं था",
    slightRight: "एसे आगदाथिं था",
    sharpLeft: "गोख्रों आगसिथिं फिराय",
    sharpRight: "गोख्रों आगदाथिं फिराय",
    uturn: "इउ-टर्न ला",
    roundabout: "गुल चक्करनिफ्राय {exit} लामा ला",
    ontoRoad: "{road} आव {instruction}",
    onRoad: "{road} जों {instruction}",
  },
  sa: {
    depart: "यात्राम् आरभताम्",
    arrive: "भवान् स्वगन्तव्यं प्राप्तवान्",
    straight: "सरलम् अग्रे गच्छतु",
    left: "वामतः आवर्तताम्",
    right: "दक्षिणतः आवर्तताम्",
    slightLeft: "किञ्चित् वामतः तिष्ठतु",
    slightRight: "किञ्चित् दक्षिणतः तिष्ठतु",
    sharpLeft: "तीव्रं वामतः आवर्तताम्",
    sharpRight: "तीव्रं दक्षिणतः आवर्तताम्",
    uturn: "प्रत्यावर्तनं करोतु",
    roundabout: "वृत्तचतुष्पथे {exit} निर्गमं गृह्णातु",
    ontoRoad: "{road} मार्गे {instruction}",
    onRoad: "{road} द्वारा {instruction}",
  },
  mni: {
    depart: "ꯈꯣꯡꯆꯠ ꯍꯧꯔꯣ",
    arrive: "ꯅꯍꯥꯛ ꯆꯠꯀꯗꯕꯥ ꯃꯐꯝꯗꯥ ꯌꯧꯔꯦ",
    straight: "ꯆꯨꯝꯅꯥ ꯃꯥꯡꯗꯥ ꯆꯠꯂꯨ",
    left: "ꯑꯣꯏꯗꯥ ꯂꯩꯀꯣꯏ",
    right: "ꯌꯦꯠꯇꯥ ꯂꯩꯀꯣꯏ",
    slightLeft: "ꯈꯔꯥ ꯑꯣꯏꯗꯥ ꯂꯩꯌꯨ",
    slightRight: "ꯈꯔꯥ ꯌꯦꯠꯇꯥ ꯂꯩꯌꯨ",
    sharpLeft: "ꯀꯟꯅꯥ ꯑꯣꯏꯗꯥ ꯂꯩꯀꯣꯏ",
    sharpRight: "ꯀꯟꯅꯥ ꯌꯦꯠꯇꯥ ꯂꯩꯀꯣꯏ",
    uturn: "ꯌꯨ-ꯇꯔꯟ ꯂꯧ",
    roundabout: "ꯔꯥꯎꯟꯗꯑꯦꯕꯥꯎꯠꯇꯒꯤ {exit} ꯂꯝꯕꯤ ꯂꯧ",
    ontoRoad: "{road} ꯗꯥ {instruction}",
    onRoad: "{road} ꯃꯔꯨꯞꯇꯥ {instruction}",
  },
  sat: {
    depart: "ᱥᱟᱸᱜᱷᱟᱨ ᱮᱛᱚᱦᱚᱵ ᱢᱮ",
    arrive: "ᱟᱢ ᱟᱢᱟᱜ ᱴᱷᱟᱶ ᱨᱮᱢ ᱥᱮᱴᱮᱨ ᱮᱱᱟ",
    straight: "ᱥᱚᱡᱷᱮ ᱞᱟᱦᱟ ᱪᱟᱞᱟᱜ ᱢᱮ",
    left: "ᱞᱮᱸᱜᱟ ᱥᱮᱫ ᱟᱹᱪᱩᱨᱚᱜ ᱢᱮ",
    right: "ᱡᱚᱡᱚᱢ ᱥᱮᱫ ᱟᱹᱪᱩᱨᱚᱜ ᱢᱮ",
    slightLeft: "ᱠᱟᱹᱴᱤᱡ ᱞᱮᱸᱜᱟ ᱥᱮᱫ ᱛᱟᱦᱮᱸᱱ ᱢᱮ",
    slightRight: "ᱠᱟᱹᱴᱤᱡ ᱡᱚᱡᱚᱢ ᱥᱮᱫ ᱛᱟᱦᱮᱸᱱ ᱢᱮ",
    sharpLeft: "ᱟᱹᱰᱤ ᱞᱮᱸᱜᱟ ᱥᱮᱫ ᱟᱹᱪᱩᱨᱚᱜ ᱢᱮ",
    sharpRight: "ᱟᱹᱰᱤ ᱡᱚᱡᱚᱢ ᱥᱮᱫ ᱟᱹᱪᱩᱨᱚᱜ ᱢᱮ",
    uturn: "ᱤᱭᱩ-ᱴᱟᱨᱱ ᱦᱟᱛᱟᱣ ᱢᱮ",
    roundabout: "ᱜᱳᱞ ᱪᱚᱠ ᱠᱷᱚᱱ {exit} ᱦᱚᱨ ᱦᱟᱛᱟᱣ ᱢᱮ",
    ontoRoad: "{road} ᱨᱮ {instruction}",
    onRoad: "{road} ᱛᱮ {instruction}",
  },
  ks: {
    depart: "سَفر شۆروٗع کٔرِو",
    arrive: "تُہؠ وٲتِو پنٕنؠ مَنزِل",
    straight: "سیۆد برونٛہہ پٔکِو",
    left: "کھووُرِس موڑِو",
    right: "دَچھِنِس موڑِو",
    slightLeft: "تھوڑا کھووُرِس رۆزِو",
    slightRight: "تھوڑا دَچھِنِس رۆزِو",
    sharpLeft: "تیزی سان کھووُرِس موڑِو",
    sharpRight: "تیزی سان دَچھِنِس موڑِو",
    uturn: "یو ٹرن نِیِو",
    roundabout: "گول چَکر پؠٹھ {exit} وَتھ نِیِو",
    ontoRoad: "{road} پؠٹھ {instruction}",
    onRoad: "{road} سۭتؠ {instruction}",
  },
  sd: {
    depart: "سفر شروع ڪريو",
    arrive: "توهان پنهنجي منزل تي پهچي ويا آهيو",
    straight: "سڌو اڳتي وڌو",
    left: "کاٻي پاسي مڙو",
    right: "ساڄي پاسي مڙو",
    slightLeft: "ٿورو کاٻي رهو",
    slightRight: "ٿورو ساڄي رهو",
    sharpLeft: "تيزي سان کاٻي پاسي مڙو",
    sharpRight: "تيزي سان ساڄي پاسي مڙو",
    uturn: "يو ٽرن وٺو",
    roundabout: "گول چڪر تان {exit} رستو وٺو",
    ontoRoad: "{road} تي {instruction}",
    onRoad: "{road} ذريعي {instruction}",
  },
};

export function localizeManeuverInstruction(
  step: RouteStep,
  lang: LanguageCode
): string {
  if (lang === "en") {
    return step.instruction;
  }

  const m = MANEUVER_MAP[lang] ?? MANEUVER_MAP.en;
  const type = (step.maneuver_type || "").toLowerCase();
  const mod = (step.maneuver_modifier || "").toLowerCase().replaceAll("_", " ");
  const road = (step.street_name || "").trim();

  if (type === "arrive") {
    return m.arrive;
  }

  if (type === "depart") {
    return road ? m.onRoad.replace("{instruction}", m.depart).replace("{road}", road) : m.depart;
  }

  if (type === "roundabout" || type === "rotary") {
    const exitMatch = step.instruction.match(/exit\s+(\d+)/i);
    const exitNum = exitMatch ? exitMatch[1] : "1";
    const base = m.roundabout.replace("{exit}", exitNum);
    return road ? m.ontoRoad.replace("{instruction}", base).replace("{road}", road) : base;
  }

  let base = m.straight;
  if (mod === "uturn") {
    base = m.uturn;
  } else if (mod === "slight left") {
    base = m.slightLeft;
  } else if (mod === "slight right") {
    base = m.slightRight;
  } else if (mod === "sharp left") {
    base = m.sharpLeft;
  } else if (mod === "sharp right") {
    base = m.sharpRight;
  } else if (mod.includes("left")) {
    base = m.left;
  } else if (mod.includes("right")) {
    base = m.right;
  }

  if (!road) return base;
  return m.ontoRoad.replace("{instruction}", base).replace("{road}", road);
}
