import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicBrief,
  calculateLeadScore,
  classifyTemperature,
  computeSlaStatus,
  extractLeadSlotsDeterministic,
  generateDocChecklist,
  getRecommendedUniversityDetails,
} from './scoring.ts';

test('calculateLeadScore respects 35/30/20/15 weights and classifies Hot leads', () => {
  const breakdown = calculateLeadScore({
    targetCountry: 'UK',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.75/4.0',
    englishTestStatus: 'IELTS 7.0',
    annualBudgetUsd: 18000,
    targetIntake: 'Jan 2027',
    source: 'WhatsApp',
    messageCount: 5,
    uploadedDocsCount: 2,
  });

  assert.equal(breakdown.academicFit, 35);
  assert.equal(breakdown.financialReadiness, 30);
  assert.equal(breakdown.intakeUrgency, 20);
  assert.equal(breakdown.engagementVelocity, 15);
  assert.equal(breakdown.total, 100);
  assert.equal(classifyTemperature(breakdown.total), 'Hot');
});

test('calculateLeadScore penalizes budget below country floor', () => {
  const lowBudgetUk = calculateLeadScore({
    targetCountry: 'UK',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.3/5.0',
    englishTestStatus: 'Planning IELTS',
    annualBudgetUsd: 7000,
    targetIntake: 'Sep 2027',
    source: 'AI Web Chat',
    messageCount: 1,
  });

  assert.ok(lowBudgetUk.financialReadiness <= 11);
  assert.equal(classifyTemperature(lowBudgetUk.total), 'Warm');

  const sameBudgetMalaysia = calculateLeadScore({
    targetCountry: 'Malaysia',
    degreeLevel: 'Bachelors',
    lastGpa: 'HSC GPA 4.3/5.0',
    englishTestStatus: 'Planning IELTS',
    annualBudgetUsd: 7000,
    targetIntake: 'Sep 2027',
    source: 'AI Web Chat',
    messageCount: 1,
  });

  assert.equal(sameBudgetMalaysia.financialReadiness, 30);
  assert.ok(sameBudgetMalaysia.total > lowBudgetUk.total);
});

test('extractLeadSlotsDeterministic extracts GPA, countries, and USD budget from natural chat', () => {
  const slots = extractLeadSlotsDeterministic(
    'Hi, HSC GPA 4.3, want Malaysia or UK under $10,000 USD budget, WhatsApp +8801712345678',
  );

  assert.equal(slots.lastGpa, 'HSC GPA 4.3');
  assert.equal(slots.targetCountry, 'UK');
  assert.equal(slots.secondaryCountry, 'Malaysia');
  assert.equal(slots.annualBudgetUsd, 10000);
  assert.equal(slots.degreeLevel, 'Bachelors');
  assert.equal(slots.whatsappNumber, '+8801712345678');
});

test('generateDocChecklist creates country-specific visa documents', () => {
  const ukDocs = generateDocChecklist('t1', 'lead_1', 'UK', 'Masters');
  assert.ok(ukDocs.some((d) => d.docCode === 'BANK_SOLVENCY'));
  assert.ok(ukDocs.some((d) => d.docCode === 'TB_TEST'));

  const myDocs = generateDocChecklist('t1', 'lead_2', 'Malaysia', 'Bachelors');
  assert.ok(myDocs.some((d) => d.docCode === 'EMGS_PHOTO'));
  assert.ok(!myDocs.some((d) => d.docCode === 'TB_TEST'));
});

test('computeSlaStatus identifies breached vs active countdown vs resolved leads', () => {
  const now = Date.parse('2026-12-07T12:00:00.000Z');
  const active = computeSlaStatus(
    {
      slaDeadlineAt: '2026-12-07T12:12:00.000Z',
      firstContactedAt: null,
      stage: 'New Inquiry',
    },
    now,
  );
  assert.equal(active.isBreached, false);
  assert.equal(active.minutesRemaining, 12);
  assert.equal(active.label, '12m left to contact');

  const breached = computeSlaStatus(
    {
      slaDeadlineAt: '2026-12-07T11:50:00.000Z',
      firstContactedAt: null,
      stage: 'AI Qualifying',
    },
    now,
  );
  assert.equal(breached.isBreached, true);
  assert.equal(breached.label, 'SLA Breached');

  const contacted = computeSlaStatus(
    {
      slaDeadlineAt: '2026-12-07T11:50:00.000Z',
      firstContactedAt: '2026-12-07T11:48:00.000Z',
      stage: 'Counselor Assigned',
    },
    now,
  );
  assert.equal(contacted.isBreached, false);
  assert.equal(contacted.isResolved, true);
});

test('buildDeterministicBrief includes top 3 structured partner universities', () => {
  const brief = buildDeterministicBrief({
    fullName: 'Abrar Faiyaz Chowdhury',
    targetCountry: 'UK',
    degreeLevel: 'Masters',
    lastGpa: 'CGPA 3.61/4.0',
    englishTestStatus: 'IELTS 6.5',
    annualBudgetUsd: 17000,
    targetIntake: 'May 2027',
  });
  assert.equal(brief.recommendedUniversityDetails?.length, 3);
  assert.equal(getRecommendedUniversityDetails('Malaysia', 'Bachelors')[0].name, 'Asia Pacific University (APU)');
});
