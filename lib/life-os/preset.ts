export const PRESET_ID = 'personal-life-os';
export const PRESET_VERSION = 4;

export const sectionLabels = {
  university: 'University',
  industry: 'Industry or team project',
  career: 'Software Engineering and AI Engineering',
  interview: 'Interview preparation',
  english: 'English communication',
  fitness: 'Fitness and recovery',
  nutrition: 'Optional nutrition plan',
  recovery: 'Reading, meditation, sleep and focus',
} as const;
export type Section = keyof typeof sectionLabels;

type Item = { key: string; section: Section; name: string };
export type GoalPreset = Item & {
  area: string;
  description?: string;
  targetUnit?: string;
};
export type ProjectPreset = Item & { goal: string; type: string };
export type TaskPreset = Item & {
  goal?: string;
  project?: string;
  milestone?: boolean;
  details?: string;
};
export type HabitPreset = Item & {
  category: string;
  schedule: string;
  target: number;
  description?: string;
};
export type MealPreset = Item & { order: number; notes?: string };

export const goals: GoalPreset[] = [
  {
    key: 'university',
    section: 'university',
    area: 'Education & Skills',
    name: 'Do well in my courses this semester',
    description: 'Rename this goal to the courses or grades that matter to you.',
  },
  {
    key: 'industry',
    section: 'industry',
    area: 'Career',
    name: 'Complete my industry project',
  },
  {
    key: 'se-portfolio',
    section: 'career',
    area: 'Career',
    name: 'Become ready for a Software Engineering role',
  },
  {
    key: 'ai-portfolio',
    section: 'career',
    area: 'Career',
    name: 'Become ready for an AI Engineering role',
  },
  {
    key: 'interviews',
    section: 'interview',
    area: 'Career',
    name: 'Prepare for Software Engineering and AI Engineering interviews',
  },
  {
    key: 'communication',
    section: 'english',
    area: 'Personal Development',
    name: 'Speak technical and professional English confidently',
  },
  {
    key: 'body-weight',
    section: 'fitness',
    area: 'Fitness',
    name: 'Reach a healthy body weight',
    targetUnit: 'kg',
    description: 'Set your own target in Goals and record measured weight on Today.',
  },
  {
    key: 'sleep-recovery',
    section: 'recovery',
    area: 'Fitness',
    name: 'Protect sleep, attention and recovery',
  },
];

export const projects: ProjectPreset[] = [
  {
    key: 'industry-project',
    section: 'industry',
    goal: 'industry',
    type: 'Industry Project',
    name: 'Industry Project',
  },
  {
    key: 'se-project',
    section: 'career',
    goal: 'se-portfolio',
    type: 'Software Engineering Portfolio',
    name: 'Software Engineering Portfolio Project',
  },
  {
    key: 'ai-project',
    section: 'career',
    goal: 'ai-portfolio',
    type: 'AI Engineering Portfolio',
    name: 'AI Engineering Portfolio Project',
  },
];

function milestone(section: Section, project: string, names: string[]): TaskPreset[] {
  return names.map((name, index) => ({
    key: `${project}-milestone-${index + 1}`,
    section,
    project,
    name,
    milestone: true,
  }));
}
export const tasks: TaskPreset[] = [
  ...[
    'Review recent lecture material',
    'Practise active recall',
    'Solve past-paper questions',
    'Record weak topics',
    'Review upcoming assessments',
  ].map((name, index) => ({
    key: `academic-starter-${index + 1}`,
    section: 'university' as const,
    goal: 'university',
    name,
    details: 'Reusable starter suggestion; schedule or edit when relevant.',
  })),
  ...[
    'List the interview topics to practise first',
    'Solve one coding problem and explain it aloud',
    'Prepare a two-minute introduction about yourself',
  ].map((name, index) => ({
    key: `interview-starter-${index + 1}`,
    section: 'interview' as const,
    goal: 'interviews',
    name,
    details: 'Record what you practised in Career.',
  })),
  ...milestone('industry', 'industry-project', [
    'Confirm project scope and requirements',
    'Plan architecture and technical approach',
    'Set up repository and development environment',
    'Deliver core implementation',
    'Test and review deliverables',
    'Prepare documentation',
    'Prepare final demonstration',
  ]),
  ...milestone('career', 'se-project', [
    'Choose project scope',
    'Write requirements and acceptance criteria',
    'Set up Git repository and architecture',
    'Implement first end-to-end feature',
    'Implement necessary validation and security',
    'Add automated tests',
    'Document design decisions',
    'Prepare demonstration and deployment instructions',
    'Practise explaining technical trade-offs',
  ]),
  ...milestone('career', 'ai-project', [
    'Choose a real problem for an AI feature',
    'Define success criteria and an evaluation set',
    'Build a first end-to-end model integration',
    'Add retrieval or tool use where it helps',
    'Add automated evaluations',
    'Add guardrails and input validation',
    'Handle model failures, latency and cost',
    'Document architecture and model decisions',
    'Prepare a technical demonstration',
  ]),
];

export const habits: HabitPreset[] = [
  {
    key: 'academic-recall',
    section: 'university',
    name: 'Academic active recall',
    category: 'Education & Skills',
    schedule: 'weekly:5',
    target: 20,
  },
  {
    key: 'english-daily',
    section: 'english',
    name: 'English speaking practice (20–30 min)',
    category: 'Personal Development',
    schedule: 'daily',
    target: 25,
  },
  {
    key: 'gym-4',
    section: 'fitness',
    name: 'Gym session',
    category: 'Fitness',
    schedule: 'custom:0110110',
    target: 16,
  },
  {
    key: 'weigh-in',
    section: 'fitness',
    name: 'Morning weight check reminder',
    category: 'Fitness',
    schedule: 'custom:1010100',
    target: 12,
    description: 'Record an actual weight separately; checking this reminder is not a measurement.',
  },
  {
    key: 'reading',
    section: 'recovery',
    name: 'Read 10 pages daily',
    category: 'Education & Skills',
    schedule: 'daily',
    target: 25,
  },
  {
    key: 'meditation',
    section: 'recovery',
    name: 'Meditate for 10 minutes',
    category: 'Personal Development',
    schedule: 'daily',
    target: 25,
  },
  {
    key: 'sleep-routine',
    section: 'recovery',
    name: 'Keep a regular sleep routine',
    category: 'Fitness',
    schedule: 'daily',
    target: 25,
    description: 'Choose a bedtime and a wake time that suit you.',
  },
  {
    key: 'phone-shutdown',
    section: 'recovery',
    name: 'Put the phone away before bed',
    category: 'Personal Development',
    schedule: 'daily',
    target: 25,
  },
];

export const meals: MealPreset[] = [
  'Breakfast',
  'Lunch',
  'Pre-workout meal or snack',
  'Post-workout meal',
  'Dinner',
  'Evening snack (optional)',
].map((name, order) => ({
  key: `meal-${order + 1}`,
  section: 'nutrition',
  name,
  order,
  notes: 'Add foods, portions, preferred time and optional planned macros when known.',
}));

export const presetItems = { goals, projects, tasks, habits, meals } as const;
