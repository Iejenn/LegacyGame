// Version number and patch notes, shown on the start screen ("What's new").
// Add a new entry at the top with every release.

export interface Release {
  version: string;
  title: string;
  notes: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.15',
    title: 'Your phone',
    notes: [
      '📱 The side menu is gone: your phone is the home screen now. Tap an app (You, Money, Jobs, People, Home, Care, School, Talent, Fun, Shop, Street, Crime) and it opens over the game. Your most recent apps sit on top.',
      '💼 The Jobs app: every job grouped by sector (service, food, trades, driving, care, safety, office, tech, teaching, dream careers). See at a glance how many you qualify for and what they pay per year; tap a job for what you\'re missing, your chance and an Apply button.',
      'No more notice board, newspaper and job sites: you apply straight from the list, 3 applications a week.',
      '📅 After skipping a week, month or year: an overview with your age, where your money went (pay, businesses, bills, living costs, food) and everything that happened.',
      '💬 Wazzapp: a chat with everyone you know. They text you now and then (closer people more often); answering costs no time and brings you closer, and some ask to borrow money. Events with someone you know land in their chat, and from a chat you can visit, call or ask them for help. Unread texts show as a badge and a small popup.',
      '📱 Every life now leaves home with a phone (it is your home screen, after all), and it never wears out. The phone plan is still $20 a week.',
      '🏪 Businesses got their own app: everything you own, how it\'s doing, and what you could start. Money keeps your cash, accounts and weekly overview.',
      '📱 App order: You, Money, Wazzapp and Home first, then the rest.',
      '🔥 Spark, the dating app: a few profiles a day, each with their own face, job, personality, interests and what they\'re looking for. Pass or like; the ring shows your chance. A match texts you on Wazzapp. Swiping costs no time.',
      '🙂 Everyone has a face now: skin, eyes, hair, glasses and beards differ per person. You see them on Spark and as Wazzapp profile pictures.',
      '❤️ The People app is gone: your contacts live in Wazzapp (closeness, who they are, what you can do together), drinks and coworker drinks moved to Fun, the roommate and adopting a child to Home, and your kids\' future (school, college and trust funds) to Money.',
      '🐾 Adopt a pet from Home, once you have your own place. New: rabbit, goldfish, snake, bearded dragon, parrot, and a horse if you own a house.',
      '🧭 Every skill\'s "how to train" now points to the right app.',
      '📖 The log is now your Diary app, grouped per day. The home screen only shows the newest line (tap it to open the Diary), and events and warnings pop up for a moment instead of scrolling past.',
    ],
  },
  {
    version: '0.14.2',
    title: 'Learn your own skills',
    notes: [
      'Fix: an heir no longer inherits a piece of every skill. Only your strongest one "runs in the family" as a small head start; everything else your heir learns themselves (plus what you did together when they were young).',
    ],
  },
  {
    version: '0.14.1',
    title: 'Mum still looks after you',
    notes: [
      'When your parent is still alive and holds the family money, you\'re no longer on the street with nothing: you live at home (no rent) and they give you about a tenth of your share (at least $10,000) to get started. The rest comes when they pass away. Heirs who already started on the street get the call home at the next midnight.',
    ],
  },
  {
    version: '0.14',
    title: 'Empires and inheritances',
    notes: [
      '👪 Inheritance is split equally between all your children, each share taxed on its own. A surviving husband or wife inherits first: your children get their share, and the family house, when they pass away too.',
      '📊 Money tab: a weekly overview of what comes in and goes out. When your businesses pay all your bills you can 🌴 retire (Work tab): skipping then goes to hobbies, walks and friends instead of shifts. New achievement: Financially free.',
      '📈 Deeper businesses: grow to a second location and then a chain, hire employees, choose cheap, normal or premium prices, run local ads or a big campaign, and deal with viral posts, bad reviews, inspections and competitors. Buy up to 10 rental properties.',
      '🏪 12 new businesses: coffee bar, bakery, barber, bike repair shop, car garage, your own gym, IT consultancy, photo studio, music school, bar, online shop and a construction company. Plus a football club for the very rich.',
      '💼 4 new careers: chef (Maison Verte Bistro), hospital nurse (needs the nursing degree), software developer, and musician.',
      '🎨 5 new hobbies: cooking, gaming, chess, DJ-ing and dance, each with gigs and gear in the Shop.',
      '💎 For the very rich: give back (a food bank, a hospital wing, a family foundation), a trip to space, a private jet (a holiday every month), a superyacht, a private island and an old master painting. Giving makes your family name respected and counts double in your dynasty score.',
      'Someone with money and no job no longer begs or waits for day labour while skipping.',
      'Tidier tabs: ✨ Try a new hobby (hobbies you haven\'t started), 🔀 Switch careers, 🩺 Health & self-care, 🎉 Nights out, and 🏪 Start a business are each one button. Retire only shows once it\'s realistic. Achievement pop-ups appear at the bottom instead of over your money. The You tab\'s menu buttons are gone (they\'re in ☰).',
    ],
  },
  {
    version: '0.13.2',
    title: 'Your business is your job',
    notes: [
      'Owning a business or rental property now counts as income: landlords rent you an apartment, the bank gives you a mortgage, and dates take you seriously, even without a job.',
      'Studying while you skip: enrol once, then skip days, weeks or months and the routine goes to class every weekday evening, even when you\'re a bit tired (it naps first instead of sleeping through class). College degrees in nursing, education, law and computer science now count too; before, skipping never went to those classes.',
    ],
  },
  {
    version: '0.13.1',
    title: 'Debts and death duties',
    notes: [
      'Pay off your mortgage (or your other loans) early from the Money tab: you pay what\'s left and skip the interest. A paid-off house passes to your heir free and clear.',
      'Inheritance tax is now clear and fairer: the first $100,000 is tax-free, then 20% up to $1M and 40% above. The family home, the car and a trust fund pass on tax-free. (It used to be a flat 30% off everything.) The death screen shows what the tax took.',
    ],
  },
  {
    version: '0.13',
    title: 'Money well spent',
    notes: [
      '🛎️ Household staff (Home tab): a cleaner, a private chef and a personal trainer. Paid weekly, they keep you clean, fed and fit every day.',
      '🏰 Move up in the world: trade your house in for a villa, a penthouse or a mansion. Better nights, a better mood, and your heir inherits it.',
      '🚗 Better cars (Shop): brand-new, sports or luxury. They turn heads (better luck on dates) and pass to your heir.',
      '👪 Your kids\' future (People tab): private school (3+ years gives your heir a diploma), a $40,000 college fund that pays for their studies, and a trust fund that passes on in full, with no inheritance tax.',
      '🎰 The casino, horse races and lottery are one "Casino & betting" button, and trips are one "Holidays" button.',
      'Rental properties: "Fix up your flat" instead of "Work at your flat".',
    ],
  },
  {
    version: '0.12.14',
    title: 'Fewer recessions',
    notes: [
      'Recessions are much rarer: about one every 10 years instead of every 2–3. Layoffs during one are less likely, and you can only be laid off once per recession.',
    ],
  },
  {
    version: '0.12.13',
    title: 'Fairer layoffs, proper breakfasts, welcome back',
    notes: [
      'Employers remember you. Laid off, or quit on good terms? Come back at the same level. Quit otherwise, or switched jobs? One level lower. Fired? The bottom rung.',
      'Recession layoffs are fairer: good workers with a couple of years in are much less likely to go, there are rumours first, and a layoff pays two weeks\' severance without a bad reference.',
      'Skipping time: the routine now eats breakfast before a shift when there\'s time, instead of working hungry and starving by the afternoon.',
    ],
  },
  {
    version: '0.12.12',
    title: 'Are you sure? And smoother months',
    notes: [
      'Skipping a month no longer stops every few days: small decisions are made for you (the safe choice, you can read it in the log), and news like a recession or a doctor\'s bill doesn\'t stop it. It still stops for rent trouble, missed shifts, promotions and anything big. A week still asks you everything.',
      'Moving city, quitting your job, selling your house and selling a business now ask first, and tell you exactly what you\'ll lose (like your job when you move).',
    ],
  },
  {
    version: '0.12.11',
    title: 'Clearer businesses, safer moves',
    notes: [
      'Money tab: each business you own has one button ("Run your cleaning company") with working there, the manager and selling inside. Manager buttons now say which business they\'re for.',
      'Moving city is now clearly "Move to the big city" or "Move back to your home town" (the bonus doesn\'t stack). Once a month at most, you need to have eaten and rested first, and you grab food on the road. Moving back and forth can no longer starve you.',
    ],
  },
  {
    version: '0.12.10',
    title: 'Who you\'re looking for',
    notes: [
      'The People tab shows everyone\'s gender: ♀️ ♂️ ⚧️.',
      'The dating app asks who you\'re looking for: women, men or everyone.',
    ],
  },
  {
    version: '0.12.9',
    title: 'Social, and businesses that work',
    notes: [
      'Businesses rebalanced: a business that\'s looked after now makes a little money from day one. A manager is cheaper and builds its reputation up to 75; working there yourself takes it all the way to 100. Nobody running it still loses money fast.',
      'Your phone, laptop and other gear warn you a month before they wear out, the Shop shows how long each has left, and skipping a year stops when something breaks or a business goes under.',
      'The People skill is now called Social, and it\'s much easier to train: going out for drinks, clubbing, concerts, the dating app, drinks with coworkers, spending time with people and even begging all count.',
      'Tap a skill on the You tab to see how to train it, and whether it keeps growing while you skip time.',
      'Skipping time now practises your strongest talent once a day in the afternoon or evening, so hobbies keep growing too.',
    ],
  },
  {
    version: '0.12.8',
    title: 'The menu, and tidier tabs',
    notes: [
      'New ☰ menu in the top right while you play: back to your lives, How to play, What\'s new, Achievements, Hall of Fame and Backups, without leaving your game.',
      'Shorter tabs: things that belong together now sit behind one button. Tap it and pick:',
      '  Work: 🔍 Look for jobs and 📜 Courses & licences. Care: 🍽️ Eat. Study: one card per course, then pay up front or with a loan. Talent: 🎤 Find a gig, per talent. Home: 🛏️ Where to sleep tonight and 🔑 Find a place to live. Shop: Basics, Hobby gear and Luxury.',
      'Quit your job is always at the bottom of the Work tab.',
      'Settings: turn the "skip a year" warning on or off, larger text, and show How to play again.',
    ],
  },
  {
    version: '0.12.7',
    title: 'A better night, a better start',
    notes: [
      'New: shower at home, any time of day, once you have a place with a shower.',
      'New: nap on the couch at home for an hour, for a bit of energy.',
      'Sleeping at home now lasts until your alarm, or until 7:00 without one (an hour before an early shift). Going to bed at 20:00 no longer wakes you at 4 in the morning.',
      'The shelter (even checking in at 18:00), motel and a friend\'s couch also let you sleep until your alarm or 7:00, instead of putting you on the street at 2 in the morning.',
      'More ways to start: the warehouse, the building site and the garage now hire you without an address. To get promoted there, you need a home.',
      'With a home, the public restroom and the soup kitchen are gone from the Care tab, and so is sleeping in your car.',
    ],
  },
  {
    version: '0.12.6',
    title: 'Smoother skipping',
    notes: [
      'Too sick to work? You now call in sick: no pay and a small hit with your boss, but it doesn\'t count toward getting fired.',
      'Skipping with low health: the routine now sees a doctor if you can afford it, eats enough to heal, and skips the running.',
      'Fix: skipping a day or week with low health stopped after every hour. It now only stops when your health drops further (under 40, 20 or 10), and tells you what helps.',
    ],
  },
  {
    version: '0.12.4',
    title: 'Life inside',
    notes: [
      'A new life that starts at 18 now really starts at 18 (it could be up to 26 before).',
      'Fix: the Hall of Fame showed debts as "$-267" instead of "−$267".',
      'Fix: in jail, working out in the yard, joining a prison crew and trying to escape did nothing. They work now.',
    ],
  },
  {
    version: '0.12.3',
    title: 'Even more growing up',
    notes: [
      'Twice as many childhood moments: 88 instead of 43. Peekaboo, a cardboard box, a snow day, a lemonade stand, the spelling bee, your first concert, the school final, your first car and your last day of school.',
      'Played from birth, you now decide when to leave home: at 18, or stay up to 26 and save $100 a year from odd jobs. Skipping the childhood sends you out at 18.',
      'Those extra years at home get their own moments: paying rent to your parents, evening courses, a school reunion, a backpacking trip.',
    ],
  },
  {
    version: '0.12.2',
    title: 'A childhood worth playing',
    notes: [
      'Every childhood is different now: moments are picked at random for each life, not the same ones every time.',
      'Over 40 childhood moments instead of 11, with a few at every age, from your first steps to your school dance.',
      'Some choices are a gamble: climb the tall tree, cheat on the test, ask someone to the dance.',
      'New ways to spend a year: Family time, Books, Explore, Draw & make, Video games and Help at home (extra pocket money). Babies and toddlers now have more than "Play".',
      'Heavy moments like your parents fighting are rarer.',
      'Fix: a life saved during childhood showed age 18 on the start screen.',
    ],
  },
  {
    version: '0.12.1',
    title: 'The Activities tab',
    notes: [
      'A new 🎲 Activities tab with everything to do for fun or self-care in one place: casino, lottery, horse races, trips, a week off, the doctor, therapy, the gym and running, cosmetic surgery.',
      'New: walk in the park, meditate, read at the library, concerts, clubbing and a spa day.',
      'Under-21s now see the casino locked ("21+") instead of not at all.',
    ],
  },
  {
    version: '0.12',
    title: 'Grow up, show off, start your way',
    notes: [
      'A new start: you leave home at 18 with $250 instead of $25. Rags to riches is the challenge for those who want the street.',
      'A new new-life screen: who you are, where your story begins (at 18 or from birth), and an optional challenge.',
      'Played your childhood? You leave home with what you saved (pocket money and that weekend job). Skip it and you get the usual $250.',
      'Play a childhood: heirs under 18 (or a new life "from birth") grow up one tap per year. Pick a focus (study, sports, music, friends, trouble) and answer a moment from each age.',
      'Study hard as a kid and you leave school with a diploma; trouble can get you a record before you\'re 18.',
      'Choose your name and gender for a new life, or leave it random. Everyone has Looks now.',
      'New careers: professional football (fitness 5+, under 28) and politics, all the way to mayor.',
      'New talents: social media and acting, each with a big break.',
      'Casino, a daily lottery ticket, trips abroad, the doctor, therapy and cosmetic surgery.',
      'Luxury: a designer watch, a diamond ring (helps proposals), art and a yacht.',
      'Every life ends with a title it\'s remembered by, and a Share button.',
      'Jail: work out, join a crew, or try to escape at night.',
      'Backups: download a life as a file and bring it back on any device (start screen).',
      '29 new events, many of them sillier than before (273 in total).',
    ],
  },
  {
    version: '0.11',
    title: 'Dynasties: raise your heir, build a family line',
    notes: [
      'Parenting: read together, play sports, music lessons. Childhood shapes your heir\'s skills and traits.',
      'Neglect has a price: a child who barely knew you won\'t carry on your name.',
      'Family line in the You tab, with a dynasty score. The family name follows the next generation: respected or infamous.',
      'Hall of Fame and 15 achievements across all your lives (start screen).',
      'Challenge starts: Rags to riches ($0), Clean hands (no crime), All alone (no family).',
      'Health and habits: smoking, drinking, fast food and exercise build up over years into conditions that change your max health. Burnout from overwork; take a week off. Injuries mean sick leave.',
      'Running and the gym in the Care tab. The autopilot goes for a run on free afternoons.',
      'Neighbourhoods: Eastside (rough), Midtown and Parkside (good schools, safe streets, richer neighbours), each with its own events.',
      'Buy-to-let: own a flat or a house and collect rent.',
      'College majors: nursing, education, law, computer science and business, each opening the top of its career. Scholarships for disciplined students.',
      'New career: law, from legal assistant to partner (law degree and bar exam).',
      'People have personalities: loyal, generous, jealous, unreliable, ambitious, funny. Rivals at work, and affairs with consequences.',
      'Eras: from the mid-2030s AI and robots automate routine jobs; seasons and holidays (Christmas, New Year, Valentine\'s, summer).',
      'Life chart (net worth and mood) and a timeline of your milestones on the death screen.',
      '41 new events (244 in total).',
    ],
  },
  {
    version: '0.10',
    title: 'Every life different: family, network, 20 careers, 200 events',
    notes: [
      'Random names (3,600 combinations) and a family: parents, siblings and grandparents, each with their own job.',
      'Family helps if you stay close: call them, ask for money or a bed, and one day they may leave you something.',
      'Your network matters: friends and family can get you a referral at their work (+20% interview odds).',
      'References: leave a job on good terms for +10% at interviews; getting fired costs you for six months.',
      'Fourteen new careers: care, trades, trucking, office, school, police, garage, hair salon, gym, bank, estate agency, newspaper, fire service and hotel.',
      'Career branches: switch tracks mid-career, e.g. senior guard → police academy, forklift driver → trucking.',
      'Family life: roommates who pay half the rent, stepchildren, adoption, and custody with child support after a divorce.',
      'Heirs often inherit one of your traits.',
      '7 new backgrounds and 6 new traits, including foster kid, army veteran, just released, Big family and Estranged.',
      'Crime: a new car-theft path, boss rungs for every path, rival crews, informants, a loan shark, laundering through your business, probation and a reentry program.',
      'Big decision: move to the big city (pay +30%, costs +$60/week), and start over.',
      'Talent breaks: record deals, gallery shows, book and magazine deals once you are well known.',
      'Careers are lifelong: senior steps take years, and with everything going right the top comes around age 40–45. Waiting at a review adds 5% (not 15%).',
      'Year → skip, with a warning first: decisions are made for you (always the safe option), and it only stops for big things like losing your job or home, jail, a birth or a death.',
      'At most one decision every 6 days, so skipping stays smooth (about 3 a month).',
      '117 new events, including event chains (a friend\'s startup, your big break), life stages from 25 to 60+, and rare big moments.',
    ],
  },
  {
    version: '0.9',
    title: 'Goals, fair rent timing and a smarter autopilot',
    notes: [
      'Rent is due on Saturday, right after payday. A new job always pays before your first rent.',
      'Pay rent now button, and payday is shown next to your bills in the Home tab.',
      'Payday shows what is really left after this week\'s rent and bills.',
      'Promotions show your odds at the Friday review, and the odds go up every week you wait.',
      'Next goals in the You tab: what to aim for, what it costs and what it unlocks.',
      '13 milestones per life, shown on the death screen as the story of that life.',
      'Your legacy: the You tab shows what your heir would get if you died today.',
      'Alarm clock in the Home tab (5:00, 6:00 or 7:00), e.g. to catch day labour after a late shift.',
      'Autopilot shops for groceries and cooks instead of eating fast food, and takes day labour when you have no job.',
      'A room costs $260 to move in ($110/week + $150 deposit): the start was a bit too easy.',
      'The scam call takes $150, not everything.',
      'Small events no longer repeat within two weeks. "Energy 30+" now means 30 is enough.',
      'Health warnings name every empty bar (food and energy).',
      'Day labour says when you started and finished.',
      'Wider start screen on desktop.',
      'Home tab in order of progress (street → shelter → room → apartment → house); stages you have moved past are hidden.',
      'Slimmer lifestyle and alarm bars, only shown once they matter.',
    ],
  },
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
