import {
  buildDeterministicBrief,
  calculateLeadScore,
  classifyTemperature,
  estimateCommissionUsd,
  generateDocChecklist,
} from '../shared/scoring.ts';
import type {
  DegreeLevel,
  IntegrationSettings,
  Lead,
  LeadSource,
  LeadStage,
  Message,
  SheetSyncLogEntry,
  StudentDocument,
  TargetCountry,
  Tenant,
  User,
} from '../shared/types.ts';

export const DEFAULT_TENANT_ID = 'tenant_apex_bd';
export const SECOND_TENANT_ID = 'ten_bridge_ctg';

export function createSeedTenants(): Tenant[] {
  return [
    {
      id: DEFAULT_TENANT_ID,
      name: 'Apex Global Education (Dhaka HQ)',
      brandDisplayName: 'Apex Global Education',
      tagline: 'Counsel your students. We handle the rest.',
      city: 'Banani, Dhaka',
      primaryCountry: 'Bangladesh',
      slaMinutes: 15,
      googleSheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      liveSheetSync: true,
      whatsappPhoneId: '109482716450912',
    },
    {
      id: SECOND_TENANT_ID,
      name: 'Scholars Bridge International (Chattogram)',
      brandDisplayName: 'Scholars Bridge Intl',
      tagline: 'Counsel your students. We handle the rest.',
      city: 'GEC Circle, Chattogram',
      primaryCountry: 'Bangladesh',
      slaMinutes: 15,
      googleSheetId: '19xKLo982PqR7mNBvCdXZyhmPPqstlbs99ZgvE1kLmN',
      liveSheetSync: true,
      whatsappPhoneId: '109482716499831',
    },
  ];
}

export function createSeedTenant(): Tenant {
  return createSeedTenants()[0];
}

export function createSeedUsers(): User[] {
  return [
    {
      id: 'usr_nadia',
      tenantId: DEFAULT_TENANT_ID,
      fullName: 'Nadia Rahman',
      email: 'nadia@apexglobal.edu.bd',
      role: 'senior_counselor',
      avatarUrl: '/src/assets/images/counselor_nadia_1796667009430.jpg',
      specialtyCountries: ['UK', 'Australia'],
      isActive: true,
    },
    {
      id: 'usr_tariq',
      tenantId: DEFAULT_TENANT_ID,
      fullName: 'Tariqul Islam',
      email: 'tariq@apexglobal.edu.bd',
      role: 'counselor',
      avatarUrl: '/src/assets/images/counselor_tariq_1796667009948.jpg',
      specialtyCountries: ['Malaysia', 'Canada'],
      isActive: true,
    },
    {
      id: 'usr_farhana',
      tenantId: DEFAULT_TENANT_ID,
      fullName: 'Farhana Kabir',
      email: 'farhana@apexglobal.edu.bd',
      role: 'visa_specialist',
      avatarUrl: '/src/assets/images/counselor_farhana_1796667010576.jpg',
      specialtyCountries: ['USA', 'UK', 'Canada'],
      isActive: true,
    },
    {
      id: 'usr_rafiq',
      tenantId: SECOND_TENANT_ID,
      fullName: 'Rafiqul Islam',
      email: 'rafiq@scholarsbridge.edu.bd',
      role: 'senior_counselor',
      avatarUrl: '/src/assets/images/counselor_tariq_1796667009948.jpg',
      specialtyCountries: ['UK', 'Australia', 'Malaysia'],
      isActive: true,
    },
  ];
}

export function createSeedSettingsMap(appUrl: string): Record<string, IntegrationSettings> {
  const cleanOrigin = appUrl && appUrl !== 'MY_APP_URL' ? appUrl.replace(/\/$/, '') : 'https://counselpilot.app';
  return {
    [DEFAULT_TENANT_ID]: {
      tenantId: DEFAULT_TENANT_ID,
      whatsappPhoneNumberId: '109482716450912',
      whatsappBusinessAccountId: '991048273645120',
      whatsappAccessTokenMasked: 'EAAGm0PX4ZCpsBA••••••••••••9K2xZ',
      whatsappHasToken: true,
      whatsappWebhookUrl: `${cleanOrigin}/api/v1/leads/ingest`,
      whatsappVerifyToken: 'apex_bd_verify_2027',
      googleSheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      googleSheetTabName: 'Apex_Admissions_2027',
      liveSheetSync: true,
      slaResponseMinutes: 15,
      slaAutoEscalate: true,
      autoAssignRoundRobin: true,
      updatedAt: new Date().toISOString(),
    },
    [SECOND_TENANT_ID]: {
      tenantId: SECOND_TENANT_ID,
      whatsappPhoneNumberId: '109482716499831',
      whatsappBusinessAccountId: '991048273645999',
      whatsappAccessTokenMasked: 'EAAGm0PX4ZCpsBA••••••••••••7M8pQ',
      whatsappHasToken: true,
      whatsappWebhookUrl: `${cleanOrigin}/api/v1/leads/ingest`,
      whatsappVerifyToken: 'bridge_ctg_verify_2027',
      googleSheetId: '19xKLo982PqR7mNBvCdXZyhmPPqstlbs99ZgvE1kLmN',
      googleSheetTabName: 'Bridge_Chattogram_2027',
      liveSheetSync: true,
      slaResponseMinutes: 15,
      slaAutoEscalate: true,
      autoAssignRoundRobin: true,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function createSeedSettings(appUrl: string): IntegrationSettings {
  return createSeedSettingsMap(appUrl)[DEFAULT_TENANT_ID];
}

interface RawSeedLead {
  id: string;
  tenantId?: string;
  fullName: string;
  whatsappNumber: string;
  email: string;
  city: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  lastGpa: string;
  englishTestStatus: string;
  annualBudgetUsd: number;
  targetIntake: string;
  stage: LeadStage;
  source: LeadSource;
  utmSource: string;
  utmCampaign: string;
  assignedCounselorId: string | null;
  aiTakeover: boolean;
  slaOffsetMinutes: number;
  contacted: boolean;
  magicPortalToken: string;
  notes: string;
  messages: Array<{ senderType: Message['senderType']; senderName: string; body: string; minsAgo: number }>;
  docStates?: Record<string, { status: StudentDocument['status']; fileName?: string; notes?: string }>;
}

const RAW_LEADS: RawSeedLead[] = [
  {
    id: 'lead_01',
    fullName: 'Tanvir Ahmed Chowdhury',
    whatsappNumber: '+8801711458290',
    email: 'tanvir.chowdhury@gmail.com',
    city: 'Dhaka',
    targetCountry: 'UK',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.68/4.0 (BRACU CSE)',
    englishTestStatus: 'IELTS 7.0',
    annualBudgetUsd: 17500,
    targetIntake: 'Jan 2027',
    stage: 'New Inquiry',
    source: 'WhatsApp',
    utmSource: 'whatsapp_click_to_chat',
    utmCampaign: 'dhaka_uk_msc_jan27',
    assignedCounselorId: 'usr_nadia',
    aiTakeover: false,
    slaOffsetMinutes: 11,
    contacted: false,
    magicPortalToken: 'tk_tanvir_uk27',
    notes: 'Graduated BRAC University CSE. Interested in MSc Data Science & AI in London or Hertfordshire.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Tanvir Ahmed Chowdhury',
        body: 'Assalamualaikum, I have CGPA 3.68 from BRACU CSE and IELTS 7.0 overall. Looking for UK MSc Data Science for Jan 2027 intake, budget around $17,500.',
        minsAgo: 5,
      },
      {
        senderType: 'CounselPilot AI',
        senderName: 'CounselPilot AI',
        body: 'Walaikum Assalam Tanvir! Your 3.68 CGPA and IELTS 7.0 make you eligible for merit scholarships (£2,000–£4,000) at Hertfordshire, Coventry, and Portsmouth. I have unlocked your document upload portal and assigned Senior Counselor Nadia Rahman.',
        minsAgo: 4,
      },
    ],
  },
  {
    id: 'lead_02',
    fullName: 'Nusrat Jahan Mim',
    whatsappNumber: '+8801819334102',
    email: 'nusrat.mim@gmail.com',
    city: 'Chattogram',
    targetCountry: 'Malaysia',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.50/5.0',
    englishTestStatus: 'MOI Letter',
    annualBudgetUsd: 7800,
    targetIntake: 'Feb 2027',
    stage: 'AI Qualifying',
    source: 'AI Web Chat',
    utmSource: 'website_chat',
    utmCampaign: 'chattogram_malaysia_feb27',
    assignedCounselorId: 'usr_tariq',
    aiTakeover: false,
    slaOffsetMinutes: -8,
    contacted: false,
    magicPortalToken: 'tk_nusrat_my27',
    notes: 'Prefers Kuala Lumpur campus with English-medium BBA / Computer Science.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Nusrat Jahan Mim',
        body: 'Hi, HSC GPA 4.50 from Chattogram Cantt College. Want Malaysia Bachelors under $8,000 USD per year.',
        minsAgo: 23,
      },
      {
        senderType: 'CounselPilot AI',
        senderName: 'CounselPilot AI',
        body: 'Great profile, Nusrat! APU and Taylor’s University fit well under $8,000/yr with EMGS visa processing in 4–6 weeks. Do you have your passport ready?',
        minsAgo: 22,
      },
      {
        senderType: 'Student',
        senderName: 'Nusrat Jahan Mim',
        body: 'Yes passport is valid till 2031, just collecting HSC transcript from college.',
        minsAgo: 18,
      },
    ],
  },
  {
    id: 'lead_03',
    fullName: 'Mahmudul Hasan Sakib',
    whatsappNumber: '+8801912776543',
    email: 'sakib.mahmud@yahoo.com',
    city: 'Sylhet',
    targetCountry: 'Australia',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.55/4.0 (SUST)',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 21000,
    targetIntake: 'Feb 2027',
    stage: 'Counselor Assigned',
    source: 'Website Form',
    utmSource: 'google_search',
    utmCampaign: 'aus_masters_sylhet',
    assignedCounselorId: 'usr_nadia',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_sakib_au27',
    notes: 'Father is a tea-estate supplier in Sylhet; strong FDR solvency ready for Deakin / Macquarie.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Mahmudul Hasan Sakib',
        body: 'Submitted my eligibility form for Australia MSc Business Analytics Feb 2027.',
        minsAgo: 90,
      },
      {
        senderType: 'CounselPilot AI',
        senderName: 'CounselPilot AI',
        body: 'Thanks Sakib! Score 91/100. Deakin University offers a 25% STEM Merit Scholarship for SUST graduates with 3.5+ CGPA.',
        minsAgo: 89,
      },
      {
        senderType: 'Counselor',
        senderName: 'Nadia Rahman',
        body: 'Hi Sakib, Nadia here from Apex Global Dhaka. Let’s review your GS statement and sponsor FDR documents today at 4:30 PM.',
        minsAgo: 45,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'sakib_passport_bio.jpg', notes: 'Passport valid until Nov 2032 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'sust_official_transcript.pdf', notes: 'CGPA 3.55/4.0 verified - Passed' },
      ENGLISH: { status: 'Uploaded', fileName: 'ielts_trf_65.pdf', notes: 'Awaiting TRF number cross-check' },
    },
  },
  {
    id: 'lead_04',
    fullName: 'Tasnim Tabassum Orpa',
    whatsappNumber: '+8801755889120',
    email: 'tasnim.orpa@gmail.com',
    city: 'Dhaka',
    targetCountry: 'Canada',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.83/5.0',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 16500,
    targetIntake: 'Sep 2027',
    stage: 'Docs Pending',
    source: 'Meta Ad',
    utmSource: 'meta_ig_reels',
    utmCampaign: 'canada_ug_2027',
    assignedCounselorId: 'usr_tariq',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_tasnim_ca27',
    notes: 'Viqarunnisa alumna. Targeting University of Windsor CS Co-op.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Tariqul Islam',
        body: 'Tasnim, please upload your HSC mark sheet and GIC bank confirmation via your portal link so we can submit before the early entrance scholarship cutoff.',
        minsAgo: 180,
      },
      {
        senderType: 'Student',
        senderName: 'Tasnim Tabassum Orpa',
        body: 'Uploaded my passport! Uploading HSC transcript tonight.',
        minsAgo: 120,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'tasnim_passport.jpg', notes: 'Passport valid until 2030 - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'ielts_65_tasnim.pdf', notes: 'Overall 6.5 (no band below 6.0) - Passed' },
      TRANSCRIPT: { status: 'Rejected', fileName: 'hsc_blurry_photo.jpg', notes: 'Image glare obscured GPA table — please re-upload clear scan.' },
    },
  },
  {
    id: 'lead_05',
    fullName: 'Farhan Sadik Rafi',
    whatsappNumber: '+8801688234511',
    email: 'farhan.rafi@gmail.com',
    city: 'Rajshahi',
    targetCountry: 'UK',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.25/5.0',
    englishTestStatus: 'Planning IELTS',
    annualBudgetUsd: 11500,
    targetIntake: 'Sep 2027',
    stage: 'AI Qualifying',
    source: 'Meta Ad',
    utmSource: 'facebook_lead_ad',
    utmCampaign: 'rajshahi_uk_ug',
    assignedCounselorId: 'usr_nadia',
    aiTakeover: false,
    slaOffsetMinutes: -14,
    contacted: false,
    magicPortalToken: 'tk_farhan_uk27',
    notes: 'Budget slightly tight for UK; may pivot to UK Foundation or Malaysia dual-degree.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Farhan Sadik Rafi',
        body: 'I want UK Bachelors with around $11,500 budget and haven’t taken IELTS yet.',
        minsAgo: 31,
      },
      {
        senderType: 'CounselPilot AI',
        senderName: 'CounselPilot AI',
        body: 'Thanks Farhan! With $11,500/yr, we recommend UK universities with £3,000 regional scholarships OR a 2+1 Malaysia-to-UK transfer degree. Have you booked your IELTS date yet?',
        minsAgo: 30,
      },
    ],
  },
  {
    id: 'lead_06',
    fullName: 'Sadia Afrin Proma',
    whatsappNumber: '+8801798112233',
    email: 'sadia.proma@gmail.com',
    city: 'Dhaka',
    targetCountry: 'USA',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.82/4.0 (NSU BBA)',
    englishTestStatus: 'IELTS 7.5',
    annualBudgetUsd: 24000,
    targetIntake: 'Jan 2027',
    stage: 'Offer Applied',
    source: 'Website Form',
    utmSource: 'organic_google',
    utmCampaign: 'us_stem_mba',
    assignedCounselorId: 'usr_farhana',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_sadia_us27',
    notes: 'Applied to USF and ASU STEM MBA. Strong GMAT waiver profile.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Farhana Kabir',
        body: 'Your USF application is submitted! Once the conditional offer arrives this week, we will prepare your I-20 bank solvency packet.',
        minsAgo: 300,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'sadia_passport.pdf', notes: 'Passport valid until 2033 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'nsu_transcript_382.pdf', notes: 'CGPA 3.82/4.0 verified - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'ielts_75_trf.pdf', notes: 'IELTS 7.5 overall - Passed' },
      SOP: { status: 'AI Verified', fileName: 'sadia_sop_final.pdf', notes: 'Clear STEM MBA progression - Passed' },
    },
  },
  {
    id: 'lead_07',
    fullName: 'Mehedi Hasan Joy',
    whatsappNumber: '+8801722908712',
    email: 'mehedi.joy@gmail.com',
    city: 'Khulna',
    targetCountry: 'Malaysia',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.20/4.0 (KUET)',
    englishTestStatus: 'MOI Letter',
    annualBudgetUsd: 6200,
    targetIntake: 'Jan 2027',
    stage: 'Visa Filed',
    source: 'WhatsApp',
    utmSource: 'whatsapp_broadcast',
    utmCampaign: 'malaysia_emgs_fast',
    assignedCounselorId: 'usr_tariq',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_mehedi_my27',
    notes: 'EMGS eVAL approved at 85%; passport submitted to Malaysia High Commission Dhaka.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Tariqul Islam',
        body: 'EMGS progress just hit 85%! Expecting your eVAL sticker approval within 5 working days.',
        minsAgo: 420,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'mehedi_pp.jpg', notes: 'Passport valid until 2031 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'kuet_cgpa_320.pdf', notes: 'KUET Engineering transcript verified - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'kuet_moi_letter.pdf', notes: 'Official English MOI accepted by APU - Passed' },
      EMGS_PHOTO: { status: 'AI Verified', fileName: 'mehedi_white_bg.jpg', notes: '35x45mm white background compliant - Passed' },
    },
  },
  {
    id: 'lead_08',
    fullName: 'Anika Tabassum Nawal',
    whatsappNumber: '+8801844560981',
    email: 'anika.nawal@gmail.com',
    city: 'Dhaka',
    targetCountry: 'UK',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.42/4.0 (IUB)',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 16000,
    targetIntake: 'Jan 2027',
    stage: 'Enrolled',
    source: 'Website Form',
    utmSource: 'google_ads',
    utmCampaign: 'uk_cas_dhaka',
    assignedCounselorId: 'usr_nadia',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_anika_uk27',
    notes: 'UK Student Route Visa granted! Flying to London Jan 8 for Coventry University MSc FinTech.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Anika Tabassum Nawal',
        body: 'Got my vignette stamped today! Thank you Nadia apu and the Apex team!',
        minsAgo: 1440,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'anika_passport.pdf', notes: 'Valid until 2032 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'iub_transcript.pdf', notes: 'CGPA 3.42 verified - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'ielts_65.pdf', notes: 'IELTS 6.5 verified - Passed' },
      BANK_SOLVENCY: { status: 'AI Verified', fileName: 'citybank_28day.pdf', notes: '28-day maturity verified - Passed' },
      TB_TEST: { status: 'AI Verified', fileName: 'iom_dhaka_tb.pdf', notes: 'IOM Dhaka clearance valid - Passed' },
      SOP: { status: 'AI Verified', fileName: 'anika_sop.pdf', notes: 'Approved - Passed' },
    },
  },
  {
    id: 'lead_09',
    fullName: 'Rashedul Karim',
    whatsappNumber: '+8801715609123',
    email: 'rashed.karim@gmail.com',
    city: 'Cumilla',
    targetCountry: 'Canada',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 2.95/4.0 (CU)',
    englishTestStatus: 'No Test Yet',
    annualBudgetUsd: 9500,
    targetIntake: 'Sep 2028',
    stage: 'New Inquiry',
    source: 'Meta Ad',
    utmSource: 'facebook_lead_ad',
    utmCampaign: 'broad_study_abroad',
    assignedCounselorId: 'usr_tariq',
    aiTakeover: false,
    slaOffsetMinutes: 9,
    contacted: false,
    magicPortalToken: 'tk_rashed_ca28',
    notes: 'Needs budget counseling — Canada Masters floor is ~$15k; suggest Malaysia or Germany public options.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Rashedul Karim',
        body: 'Can I go to Canada Masters with $9,500 budget and no IELTS?',
        minsAgo: 6,
      },
      {
        senderType: 'CounselPilot AI',
        senderName: 'CounselPilot AI',
        body: 'Hi Rashedul! Canada Masters typically requires $15,000+ tuition plus GIC. However, with $9,500/yr you qualify immediately for top Malaysian universities with MOI acceptance. Would you like to compare options?',
        minsAgo: 5,
      },
    ],
  },
  {
    id: 'lead_10',
    fullName: 'Zarif Abrar Hossain',
    whatsappNumber: '+8801977341289',
    email: 'zarif.abrar@gmail.com',
    city: 'Dhaka',
    targetCountry: 'Australia',
    degreeLevel: 'Bachelors',
    lastGpa: 'A-Levels (AAB)',
    englishTestStatus: 'IELTS 7.0',
    annualBudgetUsd: 23000,
    targetIntake: 'Feb 2027',
    stage: 'Docs Pending',
    source: 'AI Web Chat',
    utmSource: 'website_chat',
    utmCampaign: 'aus_alevels_dhaka',
    assignedCounselorId: 'usr_nadia',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_zarif_au27',
    notes: 'Scholastica A-Levels AAB. Applying Macquarie BSc Actuarial Science.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Nadia Rahman',
        body: 'Zarif, upload your A-Level statement of results and GS statement through the magic link.',
        minsAgo: 210,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'zarif_passport.jpg', notes: 'Valid until 2033 - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'zarif_ielts_70.pdf', notes: 'IELTS 7.0 overall - Passed' },
    },
  },
  {
    id: 'lead_11',
    fullName: 'Tahmidul Islam Nabil',
    whatsappNumber: '+8801611904321',
    email: 'nabil.tahmid@gmail.com',
    city: 'Chattogram',
    targetCountry: 'USA',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.92/5.0',
    englishTestStatus: 'Duolingo 125',
    annualBudgetUsd: 20000,
    targetIntake: 'Jan 2027',
    stage: 'Counselor Assigned',
    source: 'WhatsApp',
    utmSource: 'whatsapp_direct',
    utmCampaign: 'usa_spring_27',
    assignedCounselorId: 'usr_farhana',
    aiTakeover: false,
    slaOffsetMinutes: 13,
    contacted: false,
    magicPortalToken: 'tk_nabil_us27',
    notes: 'Strong HSC GPA 4.92 + SAT 1380; eligible for ASU and USF merit scholarship.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Tahmidul Islam Nabil',
        body: 'Hello, I have HSC GPA 4.92, Duolingo 125, SAT 1380. Looking for Spring 2027 USA CS.',
        minsAgo: 2,
      },
    ],
  },
  {
    id: 'lead_12',
    fullName: 'Maliha Rahman Tithi',
    whatsappNumber: '+8801733556712',
    email: 'maliha.tithi@gmail.com',
    city: 'Dhaka',
    targetCountry: 'UK',
    degreeLevel: 'Foundation',
    lastGpa: 'O-Levels (6 As)',
    englishTestStatus: 'UKVI IELTS 6.0',
    annualBudgetUsd: 15500,
    targetIntake: 'Jan 2027',
    stage: 'Offer Applied',
    source: 'Website Form',
    utmSource: 'google_search',
    utmCampaign: 'uk_foundation_dhaka',
    assignedCounselorId: 'usr_nadia',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_maliha_uk27',
    notes: 'Conditional offer received from Hertfordshire International College; awaiting tuition deposit.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Nadia Rahman',
        body: 'Offer letter received! Sharing tuition wire instructions for the £4,000 CAS deposit.',
        minsAgo: 500,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'maliha_pp.pdf', notes: 'Valid until 2031 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'olevel_cert.pdf', notes: 'Cambridge O-Level verified - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'ukvi_ielts_60.pdf', notes: 'UKVI SELT verified - Passed' },
    },
  },
  {
    id: 'lead_13',
    fullName: 'Shafqat Bin Karim',
    whatsappNumber: '+8801552408910',
    email: 'shafqat.karim@gmail.com',
    city: 'Sylhet',
    targetCountry: 'Malaysia',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 3.90/5.0',
    englishTestStatus: 'Planning IELTS',
    annualBudgetUsd: 5200,
    targetIntake: 'May 2027',
    stage: 'New Inquiry',
    source: 'Meta Ad',
    utmSource: 'meta_carousel',
    utmCampaign: 'malaysia_under_6k',
    assignedCounselorId: 'usr_tariq',
    aiTakeover: false,
    slaOffsetMinutes: -4,
    contacted: false,
    magicPortalToken: 'tk_shafqat_my27',
    notes: 'Interested in Segi or APU IT diploma-to-degree pathway.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Shafqat Bin Karim',
        body: 'HSC GPA 3.90, can I apply Malaysia IT for May 2027 under $5,500?',
        minsAgo: 19,
      },
    ],
  },
  {
    id: 'lead_14',
    fullName: 'Ishrat Jahan Era',
    whatsappNumber: '+8801822901122',
    email: 'ishrat.era@gmail.com',
    city: 'Dhaka',
    targetCountry: 'Australia',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.60/4.0 (IBA JU)',
    englishTestStatus: 'PTE 65',
    annualBudgetUsd: 22500,
    targetIntake: 'Feb 2027',
    stage: 'Visa Filed',
    source: 'WhatsApp',
    utmSource: 'referral_alumni',
    utmCampaign: 'aus_subclass_500',
    assignedCounselorId: 'usr_farhana',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_ishrat_au27',
    notes: 'CoE issued by Macquarie University. Subclass 500 biometric completed at VFS Dhaka.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Farhana Kabir',
        body: 'Biometrics confirmed! Monitoring ImmiAccount daily for Subclass 500 visa grant.',
        minsAgo: 620,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'ishrat_pp.pdf', notes: 'Valid until 2032 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'ju_iba_transcript.pdf', notes: 'CGPA 3.60 verified - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'pte_65_score.pdf', notes: 'PTE 65 verified - Passed' },
      GS_STATEMENT: { status: 'AI Verified', fileName: 'ishrat_gs_final.pdf', notes: 'GS criteria passed - Passed' },
      SOP: { status: 'AI Verified', fileName: 'ishrat_sop.pdf', notes: 'Approved - Passed' },
    },
  },
  {
    id: 'lead_15',
    fullName: 'Nafis Fuad Shuvo',
    whatsappNumber: '+8801776230945',
    email: 'nafis.shuvo@gmail.com',
    city: 'Dhaka',
    targetCountry: 'Canada',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.38/4.0 (AIUB)',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 17000,
    targetIntake: 'Sep 2027',
    stage: 'Enrolled',
    source: 'Website Form',
    utmSource: 'google_search',
    utmCampaign: 'canada_fall_27',
    assignedCounselorId: 'usr_tariq',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_nafis_ca27',
    notes: 'Study permit approved! Enrolled at University of Windsor MEng Electrical.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Tariqul Islam',
        body: 'Welcome to the Enrolled cohort, Nafis! Pre-departure briefing is scheduled for Friday.',
        minsAgo: 2000,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'nafis_pp.pdf', notes: 'Valid until 2031 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'aiub_transcript.pdf', notes: 'CGPA 3.38 verified - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'ielts_65_nafis.pdf', notes: 'IELTS 6.5 verified - Passed' },
      GIC_PROOF: { status: 'AI Verified', fileName: 'scotia_gic_20635.pdf', notes: 'CAD $20,635 GIC confirmed - Passed' },
      SOP: { status: 'AI Verified', fileName: 'nafis_study_plan.pdf', notes: 'Approved - Passed' },
    },
  },
  {
    id: 'lead_16',
    fullName: 'Humayra Kabir Riya',
    whatsappNumber: '+8801919874410',
    email: 'humayra.riya@gmail.com',
    city: 'Dhaka',
    targetCountry: 'UK',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.67/5.0',
    englishTestStatus: 'IELTS 6.0',
    annualBudgetUsd: 14800,
    targetIntake: 'Jan 2027',
    stage: 'Docs Pending',
    source: 'AI Web Chat',
    utmSource: 'website_chat',
    utmCampaign: 'uk_jan27_dhaka',
    assignedCounselorId: 'usr_nadia',
    aiTakeover: false,
    slaOffsetMinutes: 7,
    contacted: true,
    magicPortalToken: 'tk_humayra_uk27',
    notes: 'Needs 28-day bank statement maturation check before applying CAS.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Humayra Kabir Riya',
        body: 'Can my elder brother sponsor my UKVI 28-day bank funds?',
        minsAgo: 35,
      },
      {
        senderType: 'CounselPilot AI',
        senderName: 'CounselPilot AI',
        body: 'Under UKVI Student Route rules, funds must be in your own name or your parents’/legal guardian’s account—not a sibling’s. Let’s arrange transfer to your or your parents’ account 28 days prior to visa filing.',
        minsAgo: 34,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'humayra_pp.jpg', notes: 'Valid until 2032 - Passed' },
      TRANSCRIPT: { status: 'Uploaded', fileName: 'hsc_marksheet.pdf', notes: 'Pending verification' },
    },
  },
  {
    id: 'lead_17',
    fullName: 'Arifuzzaman Chowdhury',
    whatsappNumber: '+8801711902231',
    email: 'arif.chowdhury@gmail.com',
    city: 'Chattogram',
    targetCountry: 'USA',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.48/4.0 (CUET)',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 19500,
    targetIntake: 'Jan 2027',
    stage: 'Counselor Assigned',
    source: 'Website Form',
    utmSource: 'google_ads',
    utmCampaign: 'usa_engineering_ctg',
    assignedCounselorId: 'usr_farhana',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_arif_us27',
    notes: 'CUET Civil Engineering grad targeting MS Construction Management at UTA.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Farhana Kabir',
        body: 'Arif, we shortlisted UTA and USF for MS Civil/Construction. Please upload two faculty LORs.',
        minsAgo: 150,
      },
    ],
  },
  {
    id: 'lead_18',
    fullName: 'Samin Yasar',
    whatsappNumber: '+8801675440912',
    email: 'samin.yasar@gmail.com',
    city: 'Dhaka',
    targetCountry: 'Malaysia',
    degreeLevel: 'Foundation',
    lastGpa: 'SSC GPA 4.75/5.0',
    englishTestStatus: 'Booked IELTS',
    annualBudgetUsd: 5800,
    targetIntake: 'Feb 2027',
    stage: 'Offer Applied',
    source: 'WhatsApp',
    utmSource: 'whatsapp_event',
    utmCampaign: 'kl_expo_2027',
    assignedCounselorId: 'usr_tariq',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_samin_my27',
    notes: 'Taylor’s Foundation in Computing offer applied; parents visiting KL campus next month.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Tariqul Islam',
        body: 'Application submitted to Taylor’s University Foundation in Computing! Offer letter expected within 4 days.',
        minsAgo: 310,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'samin_pp.jpg', notes: 'Valid until 2031 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'ssc_transcript.pdf', notes: 'GPA 4.75 verified - Passed' },
    },
  },
  {
    id: 'lead_19',
    tenantId: SECOND_TENANT_ID,
    fullName: 'Abrar Faiyaz Chowdhury',
    whatsappNumber: '+8801817990122',
    email: 'abrar.faiyaz@gmail.com',
    city: 'Nasirabad, Chattogram',
    targetCountry: 'UK',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.61/4.0 (CUET)',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 17000,
    targetIntake: 'May 2027',
    stage: 'Docs Pending',
    source: 'Website Form',
    utmSource: 'bridge_ctg_web',
    utmCampaign: 'ctg_uk_expo',
    assignedCounselorId: 'usr_rafiq',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_abrar_ctg_uk27',
    notes: 'CUET Mechanical Engineering grad targeting UK MSc Engineering Management.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Abrar Faiyaz Chowdhury',
        body: 'Hi! I completed BSc Mechanical at CUET (CGPA 3.61) with IELTS 6.5 and $17,000 USD budget for UK May 2027.',
        minsAgo: 95,
      },
      {
        senderType: 'Counselor',
        senderName: 'Rafiqul Islam',
        body: 'Hi Abrar, Rafiqul here from Scholars Bridge Chattogram. Upload your passport and CUET transcript to finalize your Hertfordshire application.',
        minsAgo: 65,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'abrar_passport.pdf', notes: 'Valid until 2032 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'cuet_transcript.pdf', notes: 'CGPA 3.61 verified - Passed' },
      ENGLISH: { status: 'AI Verified', fileName: 'ielts_65_abrar.pdf', notes: 'IELTS 6.5 verified - Passed' },
    },
  },
  {
    id: 'lead_20',
    tenantId: SECOND_TENANT_ID,
    fullName: 'Nafisa Anjum Nishat',
    whatsappNumber: '+8801814552090',
    email: 'nafisa.nishat@gmail.com',
    city: 'GEC Circle, Chattogram',
    targetCountry: 'Australia',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.80/5.0',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 21500,
    targetIntake: 'May 2027',
    stage: 'New Inquiry',
    source: 'WhatsApp',
    utmSource: 'wa_ctg_branch',
    utmCampaign: 'ctg_aus_2027',
    assignedCounselorId: 'usr_rafiq',
    aiTakeover: false,
    slaOffsetMinutes: 10,
    contacted: false,
    magicPortalToken: 'tk_nafisa_ctg_au27',
    notes: 'Chattogram Cantonment Public College alumna targeting Macquarie Business.',
    messages: [
      {
        senderType: 'Student',
        senderName: 'Nafisa Anjum Nishat',
        body: 'Assalamualaikum, HSC GPA 4.80, IELTS 6.5. Looking for Australia Bachelors May 2027 intake.',
        minsAgo: 5,
      },
    ],
  },
  {
    id: 'lead_21',
    tenantId: SECOND_TENANT_ID,
    fullName: 'Saifuddin Mahmud',
    whatsappNumber: '+8801718903344',
    email: 'saifuddin.m@gmail.com',
    city: 'Agrabad, Chattogram',
    targetCountry: 'Malaysia',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.35/4.0 (IIUC)',
    englishTestStatus: 'MOI Letter',
    annualBudgetUsd: 7200,
    targetIntake: 'May 2027',
    stage: 'Offer Applied',
    source: 'Meta Ad',
    utmSource: 'meta_ctg_ad',
    utmCampaign: 'ctg_malaysia_mba',
    assignedCounselorId: 'usr_rafiq',
    aiTakeover: true,
    slaOffsetMinutes: 0,
    contacted: true,
    magicPortalToken: 'tk_saif_ctg_my27',
    notes: 'Applied to APU MBA; MOI letter approved by IIUC.',
    messages: [
      {
        senderType: 'Counselor',
        senderName: 'Rafiqul Islam',
        body: 'Your APU MBA offer application is under review; EMGS checklist unlocked.',
        minsAgo: 210,
      },
    ],
    docStates: {
      PASSPORT: { status: 'AI Verified', fileName: 'saifuddin_pp.pdf', notes: 'Valid until 2031 - Passed' },
      TRANSCRIPT: { status: 'AI Verified', fileName: 'iiuc_transcript.pdf', notes: 'CGPA 3.35 verified - Passed' },
    },
  },
];

export function createSeedData(appUrl: string): {
  tenants: Tenant[];
  tenant: Tenant;
  users: User[];
  leads: Lead[];
  messages: Message[];
  documents: StudentDocument[];
  syncLogs: SheetSyncLogEntry[];
  settingsMap: Record<string, IntegrationSettings>;
  settings: IntegrationSettings;
} {
  const now = Date.now();
  const tenants = createSeedTenants();
  const tenant = tenants[0];
  const users = createSeedUsers();
  const settingsMap = createSeedSettingsMap(appUrl);
  const settings = settingsMap[DEFAULT_TENANT_ID];

  const leads: Lead[] = [];
  const messages: Message[] = [];
  const documents: StudentDocument[] = [];

  RAW_LEADS.forEach((raw, index) => {
    const tId = raw.tenantId ?? DEFAULT_TENANT_ID;
    const createdIso = new Date(now - (21 - index) * 3600_000).toISOString();
    const slaDeadlineIso = new Date(now + raw.slaOffsetMinutes * 60_000).toISOString();
    const checklist = generateDocChecklist(tId, raw.id, raw.targetCountry, raw.degreeLevel, createdIso);

    if (raw.docStates) {
      checklist.forEach((doc) => {
        const override = raw.docStates?.[doc.docCode];
        if (override) {
          doc.status = override.status;
          doc.fileName = override.fileName ?? `${raw.id}_${doc.docCode.toLowerCase()}.pdf`;
          doc.fileMimeType = doc.fileName.endsWith('.jpg') ? 'image/jpeg' : 'application/pdf';
          doc.aiVerificationNotes = override.notes ?? null;
          doc.verifiedAt = override.status === 'AI Verified' ? createdIso : null;
        }
      });
    }

    const uploadedDocsCount = checklist.filter((d) => d.status === 'Uploaded' || d.status === 'AI Verified').length;
    const scoreBreakdown = calculateLeadScore({
      targetCountry: raw.targetCountry,
      degreeLevel: raw.degreeLevel,
      lastGpa: raw.lastGpa,
      englishTestStatus: raw.englishTestStatus,
      annualBudgetUsd: raw.annualBudgetUsd,
      targetIntake: raw.targetIntake,
      source: raw.source,
      messageCount: raw.messages.length,
      uploadedDocsCount,
    });

    const lead: Lead = {
      id: raw.id,
      tenantId: tId,
      fullName: raw.fullName,
      whatsappNumber: raw.whatsappNumber,
      email: raw.email,
      city: raw.city,
      targetCountry: raw.targetCountry,
      degreeLevel: raw.degreeLevel,
      lastGpa: raw.lastGpa,
      englishTestStatus: raw.englishTestStatus,
      annualBudgetUsd: raw.annualBudgetUsd,
      targetIntake: raw.targetIntake,
      stage: raw.stage,
      aiScore: scoreBreakdown.total,
      scoreBreakdown,
      temperature: classifyTemperature(scoreBreakdown.total),
      source: raw.source,
      utmSource: raw.utmSource,
      utmCampaign: raw.utmCampaign,
      assignedCounselorId: raw.assignedCounselorId,
      aiTakeover: raw.aiTakeover,
      aiHandoffBrief: buildDeterministicBrief({
        fullName: raw.fullName,
        targetCountry: raw.targetCountry,
        degreeLevel: raw.degreeLevel,
        lastGpa: raw.lastGpa,
        englishTestStatus: raw.englishTestStatus,
        annualBudgetUsd: raw.annualBudgetUsd,
        targetIntake: raw.targetIntake,
      }),
      magicPortalToken: raw.magicPortalToken,
      slaDeadlineAt: slaDeadlineIso,
      firstContactedAt: raw.contacted ? new Date(now - 600_000).toISOString() : null,
      estimatedCommissionUsd: estimateCommissionUsd(raw.targetCountry, raw.degreeLevel),
      sheetRowNumber: index + 2,
      notes: raw.notes,
      createdAt: createdIso,
      updatedAt: createdIso,
    };

    leads.push(lead);
    documents.push(...checklist);

    raw.messages.forEach((m, mIdx) => {
      messages.push({
        id: `${raw.id}_msg_${mIdx + 1}`,
        tenantId: tId,
        leadId: raw.id,
        senderType: m.senderType,
        senderName: m.senderName,
        channel: raw.source === 'AI Web Chat' ? 'Web Chat' : 'WhatsApp',
        body: m.body,
        createdAt: new Date(now - m.minsAgo * 60_000).toISOString(),
      });
    });
  });

  const syncLogs: SheetSyncLogEntry[] = [
    {
      id: 'sync_seed_1',
      tenantId: DEFAULT_TENANT_ID,
      direction: 'bidirectional',
      rowsPushed: 18,
      rowsPulled: 2,
      latencyMs: 1140,
      status: 'success',
      summary: `Synced 18 lead rows to ${settings.googleSheetTabName} and pulled 2 counselor note updates.`,
      createdAt: new Date(now - 900_000).toISOString(),
    },
    {
      id: 'sync_seed_2',
      tenantId: DEFAULT_TENANT_ID,
      direction: 'push',
      rowsPushed: 1,
      rowsPulled: 0,
      latencyMs: 920,
      status: 'success',
      summary: 'Pushed Tanvir Ahmed Chowdhury (Score 95 · Hot) from WhatsApp Cloud API webhook.',
      createdAt: new Date(now - 300_000).toISOString(),
    },
    {
      id: 'sync_seed_ctg_1',
      tenantId: SECOND_TENANT_ID,
      direction: 'bidirectional',
      rowsPushed: 3,
      rowsPulled: 1,
      latencyMs: 890,
      status: 'success',
      summary: 'Synced 3 Chattogram branch leads to Bridge_Chattogram_2027.',
      createdAt: new Date(now - 600_000).toISOString(),
    },
  ];

  return { tenants, tenant, users, leads, messages, documents, syncLogs, settingsMap, settings };
}
