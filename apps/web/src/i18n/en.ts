// apps/web/src/i18n/en.ts
// English source of truth for all user-facing strings in the web app.
// Every translatable string in /pages and /app lives here. Adding a new
// UI string? Add a key here, then use useT('key') — never hardcode inline.
//
// Keep this file boring and complete. No logic. No JSX. No defaults
// in components (the runtime falls back to the key itself if a value
// is missing, which surfaces gaps immediately during dev).

export const en = {
  // -------------------------------------------------------------------
  // Public landing page
  // -------------------------------------------------------------------
  landing: {
    brand: 'DreamClerk',
    heroHeadline: 'Live the job before you land it.',
    heroSubhead:
      "Not a course. Not a tutorial. A real job — inside a simulated company. Get hired by an AI recruiter, ship real work, and earn a verifiable experience certificate.",
    ctaCreate: 'Create your account',
    ctaHaveAccount: 'I have an account',
    heroFootnote: "No experience required. That's the point.",

    howTitle: 'How it works',
    step1Title: 'Build your profile',
    step1Desc: 'Name, education, skills, domain interests. 90 seconds. No resume.',
    step2Title: 'Get hired by AI',
    step2Desc:
      'Pick a company. Our AI recruiter interviews you. Pass, and you start Day 1.',
    step3Title: 'Work real sprints',
    step3Desc:
      'Tickets from your AI manager. Reviews from your AI tech lead. Friday ship.',
    step4Title: 'Earn XP and promote',
    step4Desc:
      'Five levels: Intern → Junior → Mid → Senior → Lead. Each promotion is gated by an interview.',
    step5Title: 'Ship a capstone',
    step5Desc:
      'A scoped project that proves you can do the work — reviewed by your AI lead.',
    step6Title: 'Get a verifiable cert',
    step6Desc:
      'A real PDF, anchored on-chain, with a QR that recruiters can scan.',
    stepLabel: 'Step {{n}}',

    companiesLoading: 'Loading companies…',
    companiesNone: 'No companies published yet. Check back soon.',
    companiesHeadlineFallback: 'Mock companies. Real tracks.',
    companiesHeadline_one: '{{n}} company. 1 track.',
    companiesHeadline_other: '{{n}} companies. {{t}} tracks.',
    companiesSubhead:
      'Every company is a fully constructed fictional employer with its own codebase, culture, and team.',
    tracksLabel_one: ' track',
    tracksLabel_other: ' tracks',
    rolePillLabel_one: ' track',
    rolePillLabel_other: ' tracks',

    // W4.9 — removed the W4.8 deferred-companies block from the landing
    // page. All 8 companies are seeded, Standards Map compliant, and
    // selectable. The "Coming {{date}}" row is no longer rendered.

    closingTitle: 'Stop watching tutorials. Start working.',
    closingSub: 'Build a portfolio of completed sprints, not completed videos.',

    // W8C — testimonials section. All entries are W8 placeholders for
    // layout validation. Real, consented testimonials replace them after
    // the first cohort runs (see docs/testimonials-scaffolding.md §Migration
    // plan). When all entries are verified:true + consent_marketing:true,
    // recompile apps/web/src/data/testimonials.json with allVerified:true
    // and the placeholder copy flips to "Real, named, verified."
    testimonialsHeading: 'What people are saying',
    testimonialsSub: 'Sample feedback from our pilot cohort.',
    testimonialsPlaceholderBadge: 'W8 PLACEHOLDER',
    testimonialsPlaceholderNotice:
      'ⓘ All entries above are W8 placeholders for layout validation. Real, consented testimonials replace them after the first cohort runs.',
    testimonialsRatingLabel: '{{n}} out of 5',
    testimonialsFilterAll: 'all',
    testimonialsFilterStudent: 'student',
    testimonialsFilterRecruiter: 'recruiter',
    testimonialsFilterHiringManager: 'hiring-manager',
    testimonialsFilterFaculty: 'faculty',
    testimonialsFilterCandidate: 'candidate',

    footer: '© DreamClerk — Live the job before you land it.',
  },

  // -------------------------------------------------------------------
  // Auth pages
  // -------------------------------------------------------------------
  login: {
    title: 'Sign in to DreamClerk',
    sub: 'Continue your sprints, portfolio, and certificates.',
    ctaKeycloak: 'Continue with email',
    ctaGoogle: 'Continue with Google',
    ctaGithub: 'Continue with GitHub',
    note: "We'll redirect you to a secure sign-in page.",
    newHere: 'New here?',
    createAccount: 'Create an account',
    error: 'Sign-in failed. Please try again.',
    signingIn: 'Signing in…',
    devSkip: '⚡ Skip Keycloak (dev)',
  },
  register: {
    title: 'Create your account',
    sub: '90 seconds. No resume. No experience needed.',
    ctaKeycloak: 'Sign up with email',
    ctaGoogle: 'Sign up with Google',
    ctaGithub: 'Sign up with GitHub',
    haveAccount: 'Already have an account?',
    signIn: 'Sign in',
    fieldName: 'Full name',
    fieldEmail: 'Email',
    fieldEducation: 'Education',
    fieldEducationPh: 'University, degree, graduation year',
    fieldSkills: 'Skills (comma separated)',
    fieldSkillsPh: 'React, SQL, Figma…',
    fieldTracks: 'Which roles interest you?',
    fieldTracksHelp: 'Pick one or more — we use this to recommend companies.',
    ctaSubmit: 'Create account & sign in',
    ctaSubmitting: 'Continuing…',
  },
  authCallback: {
    title: 'Signing you in…',
    sub: "Hold on while we confirm your session.",
    fail: "We couldn't sign you in. Please try again from the home page.",
  },

  // -------------------------------------------------------------------
  // Dashboard chrome (sidebar + header)
  // -------------------------------------------------------------------
  dashboard: {
    brand: 'DreamClerk',
    tagline: 'Live the job before you land it',
    navHome: 'Home',
    navBrowse: 'Browse',
    navBoard: 'Board',
    navCrisis: 'Crisis',
    navPortfolio: 'Portfolio',
    navCerts: 'Certs',
    navAdmin: 'Admin',
    navRecruiter: 'Recruiter view',
    signedInAs: 'Signed in as {{name}}',
    profileLink: 'Profile',
    restartTour: 'Restart tour',
    signOut: 'Sign out',
    notSignedIn: 'Not signed in',
    signIn: 'Sign in',
    loading: 'Loading…',
  },

  // -------------------------------------------------------------------
  // Certificates page
  // -------------------------------------------------------------------
  certs: {
    title: 'Your certificates',
    sub: 'Every cert is anchored on-chain and scannable via QR.',
    emptyHeading: 'No certificates yet',
    emptyBody: 'Complete a capstone to earn your first certificate.',
    loadFail: "Couldn't load certificates",
    retry: 'Retry',
    refresh: 'Refresh',
    refreshAria: 'Refresh certificates',
    loading: 'Loading your certificates…',
    issuedOn: 'Issued {{date}}',
    verify: 'Verify',
    download: 'Download',
    downloadAria: 'Download certificate PDF',
    // Tier badges
    tier: {
      pass: 'Pass',
      merit: 'Merit',
      distinction: 'Distinction',
    },
    // Anchor badge
    anchored: 'Anchored on {{network}}',
    networkMainnet: 'Polygon',
    networkAmoy: 'Amoy',
    chipTestnet: 'testnet',
    // W4.8 — more honest anchor copy. The old copy said "lands in v0.2"
    // which is a date-far promise; this says "until a wallet is connected",
    // which is the real condition for flipping isPlaceholder to false.
    anchoredPlaceholder:
      'Not yet on-chain — connect a wallet to enable real anchoring',
    anchoredOnchainAmoy: 'Anchored on Polygon Amoy (testnet)',
    anchoredOnchainMainnet: 'Anchored on Polygon',
    polygonscanLinkLabel: 'View on PolygonScan',
    anchoredOnLabel: 'Anchored {{when}}',
  },

  // -------------------------------------------------------------------
  // Recruiter marketplace (public)
  // -------------------------------------------------------------------
  recruiter: {
    title: 'Hire from DreamClerk',
    sub: 'Public, verified work — not claims.',
    searchPlaceholder: 'Search by name, skill, or company…',
    levelLabel: 'Level',
    companyLabel: 'Company',
    trackLabel: 'Track',
    certCount_one: ' certificate',
    certCount_other: ' certificates',
    visitProfile: 'View public profile',
    empty: 'No matches. Try a different search.',
  },

  // -------------------------------------------------------------------
  // Locale switcher
  // -------------------------------------------------------------------
  locale: {
    label: 'Language',
    en: 'English',
    hi: 'हिन्दी',
    switchHint: 'Switch language',
  },

  // -------------------------------------------------------------------
  // Onboarding tour
  // -------------------------------------------------------------------
  tour: {
    skip: 'Skip',
    next: 'Next',
    back: 'Back',
    finish: 'Got it',
    step1Title: 'Welcome to your company',
    step1Body:
      'Every DreamClerk worker is "hired" by a mock company. Read your Day 1 brief — it tells you who you report to, what stack you work in, and what good looks like.',
    step2Title: 'Sprints, not modules',
    step2Body:
      'Your AI manager files tickets on the sprint board. Submit work, get reviewed, ship.',
    step3Title: 'Earn a verifiable cert',
    step3Body:
      'Three sprints → interview → capstone → certificate. The cert is yours; the verify link is the recruiter\'s.',
  },
} as const;

export type Dictionary = typeof en;
// Same shape as `Dictionary`, but every leaf is `string` so non-English
// locales can hold their own translations without inheriting English
// string-literal types.
type WritableLeaf = string | { [k: string]: WritableLeaf };
export type WritableDictionary = { [K in keyof Dictionary]: WritableLeaf };
export default en;
