export const applicationStages = [
  ['saved', 'Not applied yet'],
  ['applied', 'Applied'],
  ['online_assessment', 'Online assessment'],
  ['technical_interview', 'Technical interview'],
  ['hr_interview', 'HR interview'],
  ['offer', 'Offer'],
  ['rejected', 'Rejected'],
  ['withdrawn', 'Withdrawn'],
  ['custom', 'Other stage'],
] as const;

export const roleTracks = ['SE', 'AI', 'DevOps', 'QA', 'Other'] as const;

/** A missing stage is the start of the history, before the application was added. */
export const stageLabel = (stage: string | null) =>
  stage == null
    ? 'Added'
    : (applicationStages.find(([key]) => key === stage)?.[1] ?? stage.replaceAll('_', ' '));
