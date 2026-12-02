// Version number and patch notes, shown on the start screen ("What's new").
// Add a new entry at the top with every release.

export interface Release {
  version: string;
  title: string;
  notes: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.8',
    title: 'Playtest fixes: a fairer economy and real explanations',
    notes: [
      'A room now costs $220 to move in ($110/week + $110 deposit) instead of $300.',
      'Entry jobs pay more, and the first promotion is a real raise.',
      'Broke when you get hired? Your boss gives you a $60 advance on your first pay.',
      'Day labour pays $70 and picks you more often. Pickpocketing pays less and gets you caught more.',
      'Luck is smaller: scratch cards rarely win big, found money is $40, tax letters are modest.',
      'Returning a lost wallet usually gets you a thank-you and a friend.',
      'Health warnings at 50 and 30 that say why (food or energy at 0). Skips stop below 40.',
      "You can't work a shift when you're too weak, and hunger hurts less while you sleep.",
      'Interview odds are shown on every job offer, with what would improve them.',
      'Apply for a new job while you still have one: you switch when you get hired.',
      'Rules are visible up front: landlord hygiene, shelter odds, class times that clash with your shift.',
      'The soup kitchen serves breakfast, and evening classes include a sandwich.',
      'Autopilot no longer spends your room or rent money on motels.',
      'How to play guide, version number and this changelog.',
      'Wider layout on desktop with the story log in its own column. On phones the log opens over the page.',
      'Fixes: wrong death message at home, "in the morning" theft at night, first shift blocked on hire day, weddings of near-strangers, repeated texts.',
    ],
  },
  {
    version: '0.7',
    title: 'Jail',
    notes: [
      'Only jail events happen while you are inside: cellmate, library, yard fights, visits.',
      "Skipping in jail doesn't stop for bills you can't pay from inside.",
    ],
  },
  {
    version: '0.6',
    title: 'Skills and shop',
    notes: ['Every skill shows how to train it.', 'Items you own leave the shop.'],
  },
  {
    version: '0.5',
    title: 'Skip summaries',
    notes: ['After a skip you see what your routine did and where your money went.'],
  },
  {
    version: '0.4',
    title: 'Job offers',
    notes: ['Job offers pop up after a search, only for that search.'],
  },
  {
    version: '0.3',
    title: 'Finding a job',
    notes: ['Offers come with a checklist of what you need, and last for the day.'],
  },
  {
    version: '0.2',
    title: 'Start screen',
    notes: ['Three save slots and a proper title screen.'],
  },
  { version: '0.1', title: 'First release', notes: ['Start with $25. Leave something behind.'] },
];

export const VERSION = CHANGELOG[0].version;
