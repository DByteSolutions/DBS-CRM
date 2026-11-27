import { Types } from 'mongoose';
import {
  ILead,
  ILeadActivity,
  ILeadScoreBreakdown,
  ILeadScores,
  ILeadScoringConfig,
  LeadModel,
  LeadActivityModel,
  LeadScoringConfigModel,
} from '../../models/crm/index.js';
import { logger } from '../../utils/logger.js';

export const DEFAULT_ACTIVITY_POINTS: Array<{
  activityType: string;
  points: number;
  isActive: boolean;
}> = [
  { activityType: 'Demo attended', points: 25, isActive: true },
  { activityType: 'Demo scheduled', points: 15, isActive: true },
  { activityType: 'Proposal requested', points: 20, isActive: true },
  { activityType: 'Meeting attended', points: 15, isActive: true },
  { activityType: 'Form submitted', points: 10, isActive: true },
  { activityType: 'Phone conversation completed', points: 8, isActive: true },
  { activityType: 'Call completed', points: 8, isActive: true },
  { activityType: 'Link clicked', points: 5, isActive: true },
  { activityType: 'Note added', points: 3, isActive: true },
  { activityType: 'Email sent', points: 2, isActive: true },
  { activityType: 'Email opened', points: 2, isActive: true },
  { activityType: 'Website visit', points: 2, isActive: true },
  { activityType: 'Email unsubscribed', points: -20, isActive: true },
];

export async function getOrCreateLeadScoringConfig(): Promise<ILeadScoringConfig> {
  let config = await LeadScoringConfigModel.findOne({
    configKey: 'default_lead_scoring',
  }).lean<ILeadScoringConfig | null>();

  if (!config) {
    const created = await LeadScoringConfigModel.create({
      configKey: 'default_lead_scoring',
      version: 1,
      activityPoints: DEFAULT_ACTIVITY_POINTS,
      engagementWindowDays: 30,
      qualityCriteria: [
        { key: 'budgetFit', label: 'Budget Fit', weightPercent: 30 },
        { key: 'serviceFit', label: 'Service Fit', weightPercent: 25 },
        { key: 'decisionMakerFit', label: 'Decision Maker Fit', weightPercent: 20 },
        { key: 'timelineFit', label: 'Timeline Fit', weightPercent: 15 },
        { key: 'companyFit', label: 'Company Fit', weightPercent: 10 },
      ],
      thresholds: {
        hotLifetimeScore: 80,
        warmLifetimeScore: 50,
        hotEngagementScore: 25,
        warmEngagementScore: 10,
      },
    });
    config = created.toObject();
  }

  return config!;
}

export function calculateQualityScore(
  lead: Partial<ILead>,
  config: ILeadScoringConfig
): {
  qualityScore: number;
  qualityLevel: 'Hot' | 'High' | 'Medium' | 'Low';
  criteriaBreakdown: Array<{
    criterion: string;
    weight: number;
    score: number;
    weightedScore: number;
  }>;
} {
  // 1. Budget Fit (30%)
  const maxPaise = lead.budget?.maxPaise ?? 0;
  let budgetScore = 3;
  if (maxPaise >= 200_000_000) budgetScore = 10; // >= 20L
  else if (maxPaise >= 150_000_000) budgetScore = 9; // >= 15L
  else if (maxPaise >= 100_000_000) budgetScore = 7.5; // >= 10L
  else if (maxPaise >= 50_000_000) budgetScore = 6; // >= 5L
  else if (maxPaise > 0) budgetScore = 4.5;

  // 2. Service Fit (25%)
  const svc = (lead.serviceInterest ?? '').toLowerCase();
  let serviceScore = 5;
  if (svc.includes('crm') || svc.includes('scalable crm') || svc.includes('enterprise')) {
    serviceScore = 9.5;
  } else if (svc.includes('web') || svc.includes('custom') || svc.includes('platform')) {
    serviceScore = 8.5;
  } else if (svc.includes('mobile') || svc.includes('cloud') || svc.includes('devops')) {
    serviceScore = 8.0;
  } else if (svc.length > 0) {
    serviceScore = 7.0;
  }

  // 3. Decision Maker Fit (20%)
  const desig = (lead.contactPerson?.designation ?? '').toLowerCase();
  let dmScore = 4.0;
  if (
    desig.includes('founder') ||
    desig.includes('ceo') ||
    desig.includes('cto') ||
    desig.includes('head of operations') ||
    desig.includes('director') ||
    desig.includes('vp')
  ) {
    dmScore = 9.5;
  } else if (
    desig.includes('manager') ||
    desig.includes('lead') ||
    desig.includes('consultant')
  ) {
    dmScore = 8.0;
  } else if (desig.length > 0) {
    dmScore = 6.0;
  }

  // 4. Timeline Fit (15%)
  const priority = lead.priority ?? 'Medium';
  let timelineScore = 6;
  if (priority === 'Urgent') timelineScore = 9.5;
  else if (priority === 'High') timelineScore = 8.5;
  else if (priority === 'Medium') timelineScore = 6.5;
  else timelineScore = 4.0;

  // 5. Company Fit (10%)
  const teamSize = lead.teamSize ?? '';
  let companyScore = 5;
  if (teamSize.includes('101') || teamSize.includes('250') || teamSize.includes('>250')) {
    companyScore = 9.5;
  } else if (teamSize.includes('51') || teamSize.includes('100')) {
    companyScore = 8.0;
  } else if (teamSize.includes('11') || teamSize.includes('50')) {
    companyScore = 6.5;
  } else if (teamSize.length > 0) {
    companyScore = 5.0;
  }

  const rawCriteria = [
    { key: 'budgetFit', label: 'Budget Fit', score: budgetScore },
    { key: 'serviceFit', label: 'Service Fit', score: serviceScore },
    { key: 'decisionMakerFit', label: 'Decision Maker Fit', score: dmScore },
    { key: 'timelineFit', label: 'Timeline Fit', score: timelineScore },
    { key: 'companyFit', label: 'Company Fit', score: companyScore },
  ];

  let weightedTotal = 0;
  const criteriaBreakdown = rawCriteria.map((rc) => {
    const configItem = config.qualityCriteria.find((c) => c.key === rc.key);
    const weight = configItem ? configItem.weightPercent : 20;
    const weightedScore = (rc.score * weight) / 100;
    weightedTotal += weightedScore;
    return {
      criterion: rc.label,
      weight,
      score: rc.score,
      weightedScore: Math.round(weightedScore * 100) / 100,
    };
  });

  const qualityScore = Math.min(10, Math.max(0, Math.round(weightedTotal * 10) / 10));

  let qualityLevel: 'Hot' | 'High' | 'Medium' | 'Low' = 'Low';
  if (qualityScore >= 8.5) qualityLevel = 'Hot';
  else if (qualityScore >= 7.0) qualityLevel = 'High';
  else if (qualityScore >= 5.0) qualityLevel = 'Medium';

  return { qualityScore, qualityLevel, criteriaBreakdown };
}

export function computeLeadScoresFromData(
  lead: Partial<ILead>,
  activities: ILeadActivity[],
  config: ILeadScoringConfig
): {
  scores: ILeadScores;
  scoreBreakdown: ILeadScoreBreakdown;
} {
  // Activity map
  const pointMap = new Map<string, number>();
  for (const ap of config.activityPoints) {
    if (ap.isActive) {
      pointMap.set(ap.activityType.toLowerCase(), ap.points);
    }
  }

  const now = new Date();
  const engagementCutoff = new Date(
    now.getTime() - config.engagementWindowDays * 24 * 60 * 60 * 1000
  );

  let lifetimeScore = 0;
  let engagementScore = 0;
  const activitiesContribution: Array<{
    activityType: string;
    points: number;
    timestamp: Date;
  }> = [];

  for (const act of activities) {
    const actType = act.activityType.toLowerCase();
    const pts = pointMap.get(actType) ?? 5; // default fallback if unmapped

    lifetimeScore += pts;
    activitiesContribution.push({
      activityType: act.activityType,
      points: pts,
      timestamp: act.createdAt || now,
    });

    const actDate = act.createdAt ? new Date(act.createdAt) : now;
    if (actDate >= engagementCutoff) {
      engagementScore += pts;
    }
  }

  // Ensure baseline minimums if activities exist or lead has high engagement
  if (lifetimeScore < 0) lifetimeScore = 0;
  if (engagementScore < 0) engagementScore = 0;

  // Quality calculation
  const { qualityScore, qualityLevel, criteriaBreakdown } = calculateQualityScore(lead, config);

  // Classification (Hot, Warm, Cold)
  let classification: 'Hot' | 'Warm' | 'Cold' = 'Cold';
  if (
    lifetimeScore >= config.thresholds.hotLifetimeScore ||
    engagementScore >= config.thresholds.hotEngagementScore ||
    qualityScore >= 8.0 ||
    qualityLevel === 'Hot'
  ) {
    classification = 'Hot';
  } else if (
    lifetimeScore >= config.thresholds.warmLifetimeScore ||
    engagementScore >= config.thresholds.warmEngagementScore ||
    qualityScore >= 5.0
  ) {
    classification = 'Warm';
  }

  // Normalized visual percentage bars (Intent, Engagement, Fit, Activity)
  const intentPercent = Math.min(
    100,
    Math.max(20, Math.round(qualityScore * 6 + engagementScore * 1.1 + 10))
  );
  const engagementPercent = Math.min(
    100,
    Math.max(15, Math.round(engagementScore * 2.2 + 20))
  );
  const fitPercent = Math.min(100, Math.max(25, Math.round(qualityScore * 10)));
  const activityPercent = Math.min(
    100,
    Math.max(15, Math.round(activities.length * 15 + lifetimeScore * 0.35 + 20))
  );

  const scores: ILeadScores = {
    lifetimeScore,
    engagementScore,
    qualityScore,
    intentScore: intentPercent,
    fitScore: fitPercent,
    activityScore: activityPercent,
    classification,
    qualityLevel,
    lastCalculatedAt: now,
  };

  const scoreBreakdown: ILeadScoreBreakdown = {
    intentPercent,
    engagementPercent,
    fitPercent,
    activityPercent,
    activitiesContribution,
    qualityCriteriaBreakdown: criteriaBreakdown,
  };

  return { scores, scoreBreakdown };
}

export async function recalculateLeadScores(
  leadId: string | Types.ObjectId
): Promise<ILead | null> {
  const config = await getOrCreateLeadScoringConfig();
  const [leadDoc, activities] = await Promise.all([
    LeadModel.findById(leadId),
    LeadActivityModel.find({ leadId }).sort({ createdAt: -1 }).lean<ILeadActivity[]>(),
  ]);

  if (!leadDoc) return null;

  const { scores, scoreBreakdown } = computeLeadScoresFromData(
    leadDoc.toObject(),
    activities,
    config
  );

  leadDoc.scores = scores;
  leadDoc.scoreBreakdown = scoreBreakdown;
  await leadDoc.save();

  logger.info(
    {
      leadId: leadDoc._id,
      lifetimeScore: scores.lifetimeScore,
      engagementScore: scores.engagementScore,
      qualityScore: scores.qualityScore,
      classification: scores.classification,
    },
    'Recalculated lead scores successfully'
  );

  return leadDoc.toObject();
}
