// apps/web/src/i18n/hi.ts
// Hindi translations. Shape MUST match en.ts — `WritableDictionary` from
// en.ts typechecks the keys + nesting while leaving each leaf as a free
// `string`, so Hindi values don't have to match English literals.
//
// Notes on translation choices:
// - "Live the job before you land it" → "नौकरी पाने से पहले उसे जीकर देखें"
//   (idiomatic, not literal).
// - Tier names (Pass / Merit / Distinction) stay in English because they
//   are recruiter-facing jargon in India; we'll revisit if usage shows
//   confusion.
// - "sprint", "capstone", "PR", "commit" keep English in parentheses
//   only when no clean Hindi word exists — for the rest, plain Hindi.

import type { WritableDictionary } from './en';

const hi: WritableDictionary = {
  landing: {
    brand: 'DreamClerk',
    heroHeadline: 'नौकरी पाने से पहले उसे जीकर देखें।',
    heroSubhead:
      'न कोई कोर्स, न कोई ट्यूटोरियल। एक असली नौकरी — एक सिम्युलेटेड कंपनी के अंदर। AI रिक्रूटर से इंटरव्यू, असली काम, और एक सत्यापित अनुभव प्रमाणपत्र।',
    ctaCreate: 'अपना अकाउंट बनाएँ',
    ctaHaveAccount: 'मेरा अकाउंट पहले से है',
    heroFootnote: 'किसी अनुभव की ज़रूरत नहीं। यही बात है।',

    howTitle: 'यह काम कैसे करता है',
    step1Title: 'अपनी प्रोफ़ाइल बनाएँ',
    step1Desc: 'नाम, शिक्षा, कौशल, रुचि के क्षेत्र। 90 सेकंड। कोई रिज़्यूमे नहीं।',
    step2Title: 'AI से नौकरी पाएँ',
    step2Desc:
      'एक कंपनी चुनें। हमारा AI रिक्रूटर इंटरव्यू लेगा। पास करिए, और Day 1 शुरू।',
    step3Title: 'असली sprints पर काम करें',
    step3Desc:
      'आपके AI मैनेजर की तरफ़ से टिकट। आपके AI टेक लीड की तरफ़ से रिव्यू। शुक्रवार को शिप।',
    step4Title: 'XP कमाएँ और पदोन्नत हों',
    step4Desc:
      'पाँच स्तर: Intern → Junior → Mid → Senior → Lead। हर पदोन्नति के पीछे एक इंटरव्यू है।',
    step5Title: 'एक capstone प्रोजेक्ट शिप करें',
    step5Desc:
      'एक सीमित प्रोजेक्ट जो साबित करता है कि आप काम कर सकते हैं — आपके AI लीड की समीक्षा।',
    step6Title: 'एक सत्यापित प्रमाणपत्र पाएँ',
    step6Desc:
      'एक असली PDF, ऑन-चेन एंकर के साथ, और QR से रिक्रूटर स्कैन कर सकें।',
    stepLabel: 'चरण {{n}}',

    companiesLoading: 'कंपनियाँ लोड हो रही हैं…',
    companiesNone: 'अभी कोई कंपनी प्रकाशित नहीं हुई है। बाद में देखिए।',
    companiesHeadlineFallback: 'नकली कंपनियाँ। असली tracks।',
    companiesHeadline_one: '{{n}} कंपनी। 1 track।',
    companiesHeadline_other: '{{n}} कंपनियाँ। {{t}} tracks।',
    companiesSubhead:
      'हर कंपनी एक पूरी तरह बनाई गई काल्पनिक नियोक्ता है, जिसका अपना codebase, कल्चर और टीम है।',
    tracksLabel_one: ' track',
    tracksLabel_other: ' tracks',
    rolePillLabel_one: ' track',
    rolePillLabel_other: ' tracks',

    closingTitle: 'ट्यूटोरियल देखना बंद करें। काम शुरू करें।',
    closingSub: 'पूरे किए वीडियो नहीं, पूरे किए sprints का पोर्टफोलियो बनाइए।',

    // W8C — testimonials (placeholders until real cohort data lands).
    testimonialsHeading: 'लोग क्या कह रहे हैं',
    testimonialsSub: 'हमारे पायलट कोहॉर्ट से सैंपल प्रतिक्रिया।',
    testimonialsPlaceholderBadge: 'W8 प्लेसहोल्डर',
    testimonialsPlaceholderNotice:
      'ⓘ ऊपर दिए गए सभी एंट्री लेआउट सत्यापन के लिए W8 प्लेसहोल्डर हैं। पहले कोहॉर्ट के पूरा होने पर असली, सहमति-प्राप्त testimonials इन्हें बदल देंगे।',
    testimonialsRatingLabel: '{{n}} में से 5',
    testimonialsFilterAll: 'सभी',
    testimonialsFilterStudent: 'विद्यार्थी',
    testimonialsFilterRecruiter: 'भर्तीकर्ता',
    testimonialsFilterHiringManager: 'हायरिंग मैनेजर',
    testimonialsFilterFaculty: 'शिक्षक',
    testimonialsFilterCandidate: 'उम्मीदवार',

    footer: '© DreamClerk — नौकरी पाने से पहले उसे जीकर देखें।',
  },

  login: {
    title: 'DreamClerk में साइन इन करें',
    sub: 'अपनी sprints, पोर्टफोलियो और प्रमाणपत्र जारी रखें।',
    ctaKeycloak: 'ईमेल से जारी रखें',
    ctaGoogle: 'Google से जारी रखें',
    ctaGithub: 'GitHub से जारी रखें',
    note: 'हम आपको एक सुरक्षित साइन-इन पेज पर ले जाएँगे।',
    newHere: 'पहली बार आ रहे हैं?',
    createAccount: 'अकाउंट बनाएँ',
    error: 'साइन-इन नहीं हो पाया। कृपया फिर कोशिश करें।',
    signingIn: 'साइन इन हो रहा है…',
    devSkip: '⚡ Keycloak स्किप (dev)',
  },
  register: {
    title: 'अपना अकाउंट बनाएँ',
    sub: '90 सेकंड। कोई रिज़्यूमे नहीं। अनुभव की ज़रूरत नहीं।',
    ctaKeycloak: 'ईमेल से साइन अप करें',
    ctaGoogle: 'Google से साइन अप करें',
    ctaGithub: 'GitHub से साइन अप करें',
    haveAccount: 'पहले से अकाउंट है?',
    signIn: 'साइन इन',
    fieldName: 'पूरा नाम',
    fieldEmail: 'ईमेल',
    fieldEducation: 'शिक्षा',
    fieldEducationPh: 'यूनिवर्सिटी, डिग्री, पास-आउट वर्ष',
    fieldSkills: 'कौशल (अल्प-विराम से अलग)',
    fieldSkillsPh: 'React, SQL, Figma…',
    fieldTracks: 'कौन-से रोल में रुचि है?',
    fieldTracksHelp: 'एक या ज़्यादा चुनें — हम इसी से कंपनी सुझाते हैं।',
    ctaSubmit: 'अकाउंट बनाएँ और साइन इन',
    ctaSubmitting: 'जारी है…',
  },
  authCallback: {
    title: 'आपको साइन इन किया जा रहा है…',
    sub: 'हम आपका session कन्फ़र्म कर रहे हैं…',
    fail: 'हम आपको साइन इन नहीं कर पाए। कृपया होम पेज से फिर कोशिश करें।',
  },

  dashboard: {
    brand: 'DreamClerk',
    tagline: 'नौकरी पाने से पहले उसे जीकर देखें',
    navHome: 'होम',
    navBrowse: 'ब्राउज़',
    navBoard: 'बोर्ड',
    navCrisis: 'संकट',
    navPortfolio: 'पोर्टफोलियो',
    navCerts: 'प्रमाणपत्र',
    navAdmin: 'एडमिन',
    navRecruiter: 'रिक्रूटर व्यू',
    signedInAs: '{{name}} के रूप में साइन इन',
    profileLink: 'प्रोफ़ाइल',
    restartTour: 'टूर फिर से शुरू करें',
    signOut: 'साइन आउट',
    notSignedIn: 'साइन इन नहीं किया',
    signIn: 'साइन इन',
    loading: 'लोड हो रहा है…',
  },

  certs: {
    title: 'आपके प्रमाणपत्र',
    sub: 'हर प्रमाणपत्र ऑन-चेन एंकर है और QR से स्कैन करने योग्य।',
    emptyHeading: 'अभी कोई प्रमाणपत्र नहीं है',
    emptyBody: 'अपना पहला प्रमाणपत्र पाने के लिए एक capstone पूरा करें।',
    loadFail: 'प्रमाणपत्र लोड नहीं हो पाए',
    retry: 'फिर कोशिश करें',
    refresh: 'रिफ़्रेश',
    refreshAria: 'प्रमाणपत्र रिफ़्रेश करें',
    loading: 'आपके प्रमाणपत्र लोड हो रहे हैं…',
    issuedOn: 'जारी {{date}}',
    verify: 'सत्यापित करें',
    download: 'डाउनलोड',
    downloadAria: 'प्रमाणपत्र PDF डाउनलोड करें',
    tier: {
      pass: 'उत्तीर्ण',
      merit: 'मेरिट',
      distinction: 'विशेष योग्यता',
    },
    anchored: '{{network}} पर एंकर किया गया',
    anchoredPlaceholder:
      'निर्धारक placeholder tx हैश (Polygon Amoy testnet) — असली ऑन-चेन राइट v0.2 में आएगा',
    networkMainnet: 'Polygon',
    networkAmoy: 'Amoy',
    chipTestnet: 'testnet',
  },

  recruiter: {
    title: 'DreamClerk से हायर करें',
    sub: 'सार्वजनिक, सत्यापित काम — दावे नहीं।',
    searchPlaceholder: 'नाम, कौशल, या कंपनी से खोजें…',
    levelLabel: 'स्तर',
    companyLabel: 'कंपनी',
    trackLabel: 'Track',
    certCount_one: ' प्रमाणपत्र',
    certCount_other: ' प्रमाणपत्र',
    visitProfile: 'सार्वजनिक प्रोफ़ाइल देखें',
    empty: 'कोई मिलान नहीं। कोई और खोज आज़माएँ।',
  },

  locale: {
    label: 'भाषा',
    en: 'English',
    hi: 'हिन्दी',
    switchHint: 'भाषा बदलें',
  },

  tour: {
    skip: 'छोड़ें',
    next: 'आगे',
    back: 'पीछे',
    finish: 'समझ गया',
    step1Title: 'अपनी कंपनी में आपका स्वागत है',
    step1Body:
      'हर DreamClerk कार्यकर्ता एक नकली कंपनी द्वारा "हायर" किया जाता है। अपना Day 1 brief पढ़िए — वह बताता है कि आप किसको रिपोर्ट करते हैं, कौन-सा stack इस्तेमाल करते हैं, और अच्छा कैसा दिखता है।',
    step2Title: 'मॉड्यूल नहीं, sprints',
    step2Body:
      'आपका AI मैनेजर sprint board पर टिकट लगाता है। काम सबमिट करें, रिव्यू पाएँ, शिप करें।',
    step3Title: 'एक सत्यापित प्रमाणपत्र कमाएँ',
    step3Body:
      'तीन sprints → इंटरव्यू → capstone → प्रमाणपत्र। प्रमाणपत्र आपका है; verify लिंक रिक्रूटर का है।',
  },
};

export default hi;
