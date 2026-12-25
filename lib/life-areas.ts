export const LIFE_AREAS = [
  'Fitness',
  'Personal Development',
  'Education & Skills',
  'Career',
  'Emotional Well-being',
  'Fun',
] as const;

const legacyAreas: Record<string, string> = {
  University: 'Education & Skills',
  Univerisity: 'Education & Skills',
  'Career & Business': 'Career',
  'Industry Project': 'Career',
  'Interview Preparation': 'Career',
  'Health & Fitness': 'Fitness',
  'Mental & Emotional Well-being': 'Emotional Well-being',
  // Earlier versions stored this area with a missing letter.
  'Emotional Well-bein': 'Emotional Well-being',
  'Fun & Recreation': 'Fun',
  Communication: 'Personal Development',
  Reading: 'Education & Skills',
  'Sleep & Recovery': 'Fitness',
};

export function normalizeLifeArea(area: string): string {
  return legacyAreas[area] ?? area;
}
