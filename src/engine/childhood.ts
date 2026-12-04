// Playable childhood: the years before 18, one tap per year.
//
// The adult you'll play is already set up (an heir, or a new life about to be
// kicked out at 18). `state.childhood` is an overlay on top of it: every year
// you pick a focus and answer one moment from that age, and the results
// (skills, family closeness, traits, a diploma, a record, a best friend) are
// written straight onto that future adult. At 18 the overlay goes away and
// the normal game starts.

import { addPerson } from './people';
import { freshFirstName } from './family';
import { Rng } from './rng';
import { START_MONEY } from './newGame';
import type { GameState } from './types';

export interface ChildhoodState {
  age: number;
  /** How the years were spent, for the summary and the gifts at 18. */
  focus: Record<string, number>;
  /** One line per year, shown as the childhood story. */
  story: string[];
  /** The moment waiting for an answer this year, if any. */
  moment?: string;
  /** A brand-new life (not an heir): pocket money becomes your start money. */
  fresh?: boolean;
}

export interface Focus {
  id: string;
  icon: string;
  label: string;
  minAge: number;
  /** Too old for it after this age (picture books at 14 would be odd). */
  maxAge?: number;
  skills: Record<string, number>;
  /** Closeness with parents, grandparents and siblings. */
  family?: number;
  /** Extra pocket money this year (chores, a paper round). */
  cash?: number;
  /** One is picked at random each year, so two "Play" years don't read the same. */
  texts: string[];
}

export const FOCUSES: Focus[] = [
  { id: 'play', icon: '🧸', label: 'Play', minAge: 0, maxAge: 12, skills: { people: 20 }, texts: [
    'A year of games, scraped knees and imaginary friends.',
    'Blanket forts, puddles, and a stick that is definitely a sword.',
    'You spend the whole year being a dinosaur. Nobody can stop you.',
    'Hide and seek champion of the street.',
  ] },
  { id: 'family_time', icon: '🏡', label: 'Family time', minAge: 0, skills: { people: 10 }, family: 4, texts: [
    'Sunday pancakes, bedtime stories, long walks with grandpa.',
    'You follow your parents everywhere, asking "why?" about everything.',
    'Board game nights. Someone always flips the board.',
    'A camping holiday in the rain that everyone remembers fondly anyway.',
  ] },
  { id: 'books', icon: '📖', label: 'Books', minAge: 1, skills: { writing: 25, discipline: 5 }, texts: [
    'Picture books until the pages fall out.',
    'The library card is your most prized possession.',
    'You read under the covers with a torch, long after bedtime.',
    'A whole series in one summer. You start writing your own stories.',
  ] },
  { id: 'explore', icon: '🧭', label: 'Explore', minAge: 2, maxAge: 13, skills: { fitness: 20, stealth: 5 }, texts: [
    'Every drawer, every cupboard, every corner of the garden.',
    'Climbing trees, catching frogs, coming home covered in mud.',
    'You map the whole neighbourhood on your bike.',
    'A secret den in the woods that only you and your friends know about.',
  ] },
  { id: 'make', icon: '🖍️', label: 'Draw & make', minAge: 2, skills: { painting: 25, handiwork: 15 }, texts: [
    'Crayons on paper, and occasionally on the walls.',
    'Cardboard rockets, clay monsters, a very wobbly birdhouse.',
    'The fridge is covered in your drawings.',
    'You take apart the toaster to see how it works. It never works again.',
  ] },
  { id: 'friends', icon: '🫶', label: 'Friends', minAge: 4, skills: { people: 40 }, texts: [
    'Sleepovers, group chats and a gang you\'d do anything for.',
    'You know every kid on the street by name.',
    'Birthday parties every other weekend.',
    'A best friend who knows all your secrets.',
  ] },
  { id: 'study', icon: '📚', label: 'Study hard', minAge: 5, skills: { writing: 25, tech: 15, discipline: 25 }, texts: [
    'Homework first, always. Your report cards glow.',
    'Gold stars, spelling bees and a teacher who says you\'ll go far.',
    'Times tables on the fridge, flashcards in your pocket.',
    'Top of the class, and a little bit proud of it.',
  ] },
  { id: 'sport', icon: '⚽', label: 'Sports', minAge: 5, skills: { fitness: 45, discipline: 10 }, texts: [
    'Practice three times a week and matches on Saturday.',
    'Swimming lessons, then the swim team.',
    'You make the school team. Mud, oranges at half time, glory.',
    'Every free minute on the court behind the flats.',
  ] },
  { id: 'music', icon: '🎸', label: 'Music', minAge: 6, skills: { guitar: 40, singing: 15 }, texts: [
    'Lessons, practice, and one very loud school concert.',
    'You teach yourself songs off the internet, badly, then well.',
    'The school choir. You get a solo at Christmas.',
    'Drumming on every table. Your parents buy earplugs.',
  ] },
  { id: 'games', icon: '🎮', label: 'Video games', minAge: 7, skills: { tech: 35 }, texts: [
    'Late nights and a high score nobody on the street can beat.',
    'You learn more about computers fixing your games than at school.',
    'Online friends from three countries.',
    'You start modding your favourite game.',
  ] },
  { id: 'chores', icon: '🧹', label: 'Help at home', minAge: 8, skills: { cooking: 20, discipline: 15, handiwork: 10 }, family: 2, cash: 20, texts: [
    'Dishes, laundry, mowing the lawn. Extra pocket money.',
    'You learn to cook dinner for the whole family.',
    'You fix the leaking tap yourself. Dad is impressed.',
    'A paper round before school, every morning, rain or shine.',
  ] },
  { id: 'trouble', icon: '😈', label: 'Trouble', minAge: 10, skills: { stealth: 35 }, texts: [
    'Shoplifting sweets, sneaking out, climbing where you shouldn\'t.',
    'Doorbell pranks and fireworks in the bins.',
    'You forge your parents\' signature on a report card.',
    'Hanging around the shopping centre with the older kids.',
  ] },
];

export interface MomentOption {
  label: string;
  text: string;
  effect: (s: GameState) => GameState;
  /** Some choices are a gamble: with this chance you get this outcome instead. */
  risk?: { chance: number; text: string; effect: (s: GameState) => GameState };
}

export interface Moment {
  id: string;
  ages: [number, number];
  text: string;
  /** How likely this moment is picked against the others of the same age (default 1). */
  weight?: number;
  options: MomentOption[];
}

const skill = (s: GameState, k: string, xp: number): GameState => ({ ...s, skills: { ...s.skills, [k]: Math.max(0, (s.skills[k] ?? 0) + xp) } });
const family = (s: GameState, delta: number): GameState => ({
  ...s,
  people: s.people.map((p) => (p.role === 'parent' || p.role === 'grandparent' || p.role === 'sibling' ? { ...p, closeness: Math.max(0, Math.min(100, p.closeness + delta)) } : p)),
});
const tag = (s: GameState, t: string): GameState => (s.tags.includes(t) ? s : { ...s, tags: [...s.tags, t] });
const money = (s: GameState, d: number): GameState => ({ ...s, money: Math.max(0, s.money + d) });
const friend = (s: GameState, metAt: string, closeness = 55): GameState =>
  addPerson(s, { name: freshFirstName(s, new Rng(s.rngState + s.skills.people + metAt.length)), role: 'friend', closeness, metAt, age: 18 });
const same = (s: GameState) => s;

export const MOMENTS: Moment[] = [
  // 0–3: tiny, mostly sweet.
  { id: 'first_word', ages: [0, 1], text: 'Your first word.', options: [
    { label: '"Mama"', text: 'Everyone cries a little.', effect: (s) => family(s, 4) },
    { label: '"No!"', text: 'It becomes your favourite word for years.', effect: (s) => skill(s, 'discipline', -10) },
    { label: '"Cookie"', text: 'Priorities, clearly.', effect: (s) => skill(s, 'cooking', 10) },
  ] },
  { id: 'first_steps', ages: [0, 1], text: 'You pull yourself up on the coffee table. Everyone holds their breath.', options: [
    { label: 'Walk to dad', text: 'Three wobbly steps, straight into his arms.', effect: (s) => family(s, 3) },
    { label: 'Go for the cat', text: 'The cat is not impressed. You are delighted.', effect: (s) => skill(s, 'fitness', 10) },
  ] },
  { id: 'bath_time', ages: [0, 2], text: 'Bath time. There is a rubber duck and a lot of water.', options: [
    { label: 'Splash everything', text: 'The bathroom floor floods. Pure joy.', effect: (s) => skill(s, 'people', 5) },
    { label: 'Sink the duck', text: 'A scientist is born.', effect: (s) => skill(s, 'tech', 10) },
  ] },
  { id: 'night_monster', ages: [1, 4], text: 'There is definitely a monster under the bed.', options: [
    { label: 'Run to your parents\' bed', text: 'You sleep between them for a month.', effect: (s) => family(s, 3) },
    { label: 'Look under the bed', text: 'Just socks. You feel very brave.', effect: (s) => skill(s, 'discipline', 10) },
    { label: 'Make friends with it', text: 'His name is Gerald. He likes biscuits.', effect: (s) => skill(s, 'writing', 15) },
  ] },
  { id: 'toddler', ages: [2, 3], text: 'You find a permanent marker and a white wall.', options: [
    { label: 'Draw a masterpiece', text: 'Your parents scream, then secretly take a photo.', effect: (s) => skill(s, 'painting', 40) },
    { label: 'Put the cap back on', text: 'A remarkably sensible toddler.', effect: (s) => skill(s, 'discipline', 15) },
  ] },
  { id: 'supermarket', ages: [2, 4], text: 'At the supermarket you want the big chocolate bar. The answer is no.', options: [
    { label: 'Full meltdown on the floor', text: 'The whole shop watches. You still don\'t get it.', effect: (s) => family(s, -2) },
    { label: 'Ask very, very nicely', text: 'It works. You learn the power of charm.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Sneak it into the trolley', text: 'Caught at the till.', effect: (s) => skill(s, 'stealth', 10),
      risk: { chance: 0.4, text: 'Nobody notices. Chocolate for the ride home.', effect: (s) => skill(s, 'stealth', 20) } },
  ] },
  { id: 'daycare', ages: [2, 3], text: 'Your first day at daycare. Another kid grabs your toy.', options: [
    { label: 'Share it', text: 'The teacher gives you a sticker.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Grab it back', text: 'Nobody takes your toys twice.', effect: (s) => skill(s, 'fitness', 10) },
    { label: 'Cry', text: 'Someone gets you a different toy. Better, actually.', effect: same },
  ] },
  { id: 'new_sibling', ages: [1, 6], weight: 0.6, text: 'Your parents sit you down: a baby is on the way.', options: [
    { label: 'Can\'t wait!', text: 'You help pick the name. Mostly.', effect: (s) => family(s, 4) },
    { label: 'Send it back', text: 'You sulk for a month, then you love them to bits.', effect: (s) => family(s, 1) },
  ] },
  { id: 'lost_mall', ages: [3, 6], text: 'You lose your parents in a busy shopping centre.', options: [
    { label: 'Find a security guard', text: 'Your name over the speakers. Mortifying but safe.', effect: (s) => skill(s, 'discipline', 10) },
    { label: 'Go looking yourself', text: 'You find them at the café, panicking.', effect: (s) => skill(s, 'stealth', 10),
      risk: { chance: 0.3, text: 'Two hours later the police find you in the toy shop.', effect: (s) => family(s, -3) } },
  ] },
  // 4–9: school and the street.
  { id: 'first_day', ages: [4, 5], text: 'Your first day of school. A kid in a dinosaur shirt sits next to you.', options: [
    { label: 'Say hi', text: 'Best friends by lunchtime.', effect: (s) => friend(s, 'primary school') },
    { label: 'Cry for your parents', text: 'You survive. Barely.', effect: (s) => family(s, 3) },
  ] },
  { id: 'swim_lessons', ages: [4, 7], text: 'Swimming lessons. The deep end looks very deep.', options: [
    { label: 'Jump in', text: 'You get your first diploma: 25 metres!', effect: (s) => skill(s, 'fitness', 25) },
    { label: 'Hold the edge', text: 'It takes a while, but you get there.', effect: (s) => skill(s, 'fitness', 10) },
  ] },
  { id: 'lost_tooth', ages: [5, 7], text: 'Your first wobbly tooth.', options: [
    { label: 'Wait for the tooth fairy', text: 'A coin under your pillow!', effect: (s) => money(s, 5) },
    { label: 'Pull it out with a door', text: 'Legendary at school for a week.', effect: (s) => skill(s, 'people', 15) },
  ] },
  { id: 'school_play', ages: [5, 9], text: 'The school play. Parts are handed out.', options: [
    { label: 'Ask for the lead', text: 'You get it. You remember every line.', effect: (s) => skill(s, 'acting', 35),
      risk: { chance: 0.3, text: 'You freeze on stage. Someone prompts you. Twice.', effect: (s) => skill(s, 'acting', 10) } },
    { label: 'Be Tree #3', text: 'The best tree that stage has ever seen.', effect: (s) => skill(s, 'discipline', 5) },
    { label: 'Paint the scenery', text: 'Everyone says the backdrop stole the show.', effect: (s) => skill(s, 'painting', 30) },
  ] },
  { id: 'pet', ages: [5, 10], text: 'You beg for a pet. Your parents say: "You\'ll have to look after it."', options: [
    { label: 'Promise, and mean it', text: 'Walks every morning. You learn responsibility.', effect: (s) => family(skill(s, 'discipline', 20), 2) },
    { label: 'Promise, and forget', text: 'Mum ends up walking it. Every day.', effect: (s) => family(s, -2) },
  ] },
  { id: 'broken_arm', ages: [6, 11], text: 'There is a very tall tree at the park.', options: [
    { label: 'Climb to the top', text: 'The view is amazing.', effect: (s) => skill(s, 'fitness', 20),
      risk: { chance: 0.35, text: 'A branch snaps. A cast for six weeks, signed by everyone.', effect: (s) => skill(s, 'people', 15) } },
    { label: 'Stay on the ground', text: 'You hold everyone\'s jackets.', effect: same },
  ] },
  { id: 'science_fair', ages: [7, 12], text: 'The science fair is coming up.', options: [
    { label: 'Build a volcano', text: 'It erupts all over the judge. Second place.', effect: (s) => skill(s, 'tech', 20) },
    { label: 'Build a robot', text: 'It barely moves, but it moves. First place!', effect: (s) => skill(s, 'tech', 40),
      risk: { chance: 0.4, text: 'It catches fire. Small fire. Still, you learned a lot.', effect: (s) => skill(s, 'tech', 25) } },
    { label: 'Let dad build it', text: 'It wins. You know it\'s not yours.', effect: (s) => family(s, 2) },
  ] },
  { id: 'bully', ages: [7, 10], text: 'An older kid takes your lunch money every day.', options: [
    { label: 'Tell a teacher', text: 'It stops. Some kids call you a snitch.', effect: (s) => skill(s, 'discipline', 15) },
    { label: 'Fight back', text: 'The bully never bothers you again.', effect: (s) => skill(s, 'fitness', 25),
      risk: { chance: 0.5, text: 'You get a black eye and a detention.', effect: (s) => skill(s, 'fitness', 15) } },
    { label: 'Pay up', text: 'You learn something about the world.', effect: (s) => skill(s, 'people', 10) },
  ] },
  { id: 'sleepover', ages: [7, 11], text: 'Your first sleepover at a friend\'s house.', options: [
    { label: 'Stay up all night', text: 'Ghost stories until sunrise.', effect: (s) => friend(s, 'a sleepover', 50) },
    { label: 'Get picked up at 11 pm', text: 'You missed home. That\'s okay.', effect: (s) => family(s, 3) },
  ] },
  { id: 'chess', ages: [7, 12], text: 'A teacher starts a chess club after school.', options: [
    { label: 'Join', text: 'You beat the teacher by Christmas.', effect: (s) => skill(skill(s, 'discipline', 15), 'tech', 10) },
    { label: 'Football is more fun', text: 'Probably true.', effect: (s) => skill(s, 'fitness', 15) },
  ] },
  { id: 'found_wallet', ages: [8, 14], text: 'You find a wallet on the pavement. $40 inside.', options: [
    { label: 'Hand it in', text: 'The owner gives you $10 and shakes your hand.', effect: (s) => money(s, 10) },
    { label: 'Keep the cash', text: 'Nobody will ever know. You do, though.', effect: (s) => skill(money(s, 40), 'stealth', 10) },
  ] },
  { id: 'talent_show', ages: [8, 12], text: 'The school talent show. Sign up?', options: [
    { label: 'Sing', text: 'The crowd goes wild.', effect: (s) => skill(s, 'singing', 40),
      risk: { chance: 0.3, text: 'Your voice cracks, the crowd cheers anyway.', effect: (s) => skill(s, 'singing', 20) } },
    { label: 'Tell jokes', text: 'One joke lands. One is enough.', effect: (s) => skill(s, 'people', 30) },
    { label: 'Watch from the back', text: 'Next year, maybe.', effect: same },
  ] },
  { id: 'grandparent', ages: [6, 13], weight: 0.5, text: 'Grandma gets ill and moves in with you for a while.', options: [
    { label: 'Keep her company', text: 'She teaches you cards and tells you everything about the old days.', effect: (s) => family(s, 6) },
    { label: 'Keep your distance', text: 'The house feels strange. You stay in your room.', effect: (s) => family(s, -2) },
  ] },
  { id: 'move_house', ages: [6, 14], weight: 0.6, text: 'Your parents announce you\'re moving to another town.', options: [
    { label: 'Make the best of it', text: 'New school, new friends, a fresh start.', effect: (s) => friend(skill(s, 'people', 15), 'your new school') },
    { label: 'Refuse to unpack', text: 'You stay angry for a year. Then you unpack.', effect: (s) => family(s, -4) },
  ] },
  { id: 'divorce', ages: [8, 14], weight: 0.25, text: 'Your parents are fighting every night. Through the wall you hear everything.', options: [
    { label: 'Try to keep the peace', text: 'You grow up a little too fast.', effect: (s) => skill(family(s, 5), 'discipline', 20) },
    { label: 'Stay out of the house', text: 'You find other places to be.', effect: (s) => skill(family(s, -10), 'stealth', 15) },
  ] },
  // 10–14: secondary school.
  { id: 'first_phone', ages: [10, 13], text: 'Everyone in your class has a phone except you.', options: [
    { label: 'Save up for one', text: 'Six months of pocket money. Worth it.', effect: (s) => skill(money(s, -40), 'tech', 20) },
    { label: 'Beg your parents', text: 'You get the old one, with the cracked screen.', effect: (s) => family(s, -1) },
    { label: 'Who needs a phone?', text: 'You read a lot of books instead.', effect: (s) => skill(s, 'writing', 20) },
  ] },
  { id: 'test_cheat', ages: [10, 15], text: 'Someone is passing round the answers to the maths test.', options: [
    { label: 'Take a look', text: 'Top marks. The teacher is suspicious, but can\'t prove it.', effect: (s) => skill(s, 'stealth', 15),
      risk: { chance: 0.35, text: 'Caught. Zero marks and a letter home.', effect: (s) => family(s, -4) } },
    { label: 'Study instead', text: 'A solid B. All yours.', effect: (s) => skill(s, 'discipline', 15) },
  ] },
  { id: 'caught', ages: [11, 14], text: 'You and a friend get caught stealing from the corner shop.', options: [
    { label: 'Own up', text: 'Grounded for a month. The shop owner respects it.', effect: (s) => family(s, 4) },
    { label: 'Blame your friend', text: 'It works. The friendship doesn\'t survive.', effect: (s) => skill(s, 'stealth', 20) },
  ] },
  { id: 'summer_camp', ages: [9, 14], text: 'Your parents send you to summer camp for two weeks.', options: [
    { label: 'Throw yourself in', text: 'Canoeing, campfires, a friend for life.', effect: (s) => friend(skill(s, 'fitness', 15), 'summer camp', 60) },
    { label: 'Count the days', text: 'You write very dramatic letters home.', effect: (s) => skill(s, 'writing', 20) },
  ] },
  { id: 'best_friend_moves', ages: [9, 15], weight: 0.7, text: 'Your best friend is moving to the other side of the country.', options: [
    { label: 'Promise to stay in touch', text: 'Calls every Sunday, for years.', effect: (s) => skill(s, 'people', 10) },
    { label: 'Pretend you don\'t care', text: 'You care. A lot.', effect: (s) => skill(s, 'discipline', 5) },
  ] },
  { id: 'crush', ages: [12, 15], text: 'You have a huge crush on someone in your class.', options: [
    { label: 'Write them a note', text: 'They write back: "Maybe." You frame it.', effect: (s) => skill(s, 'people', 25),
      risk: { chance: 0.4, text: 'They read it out loud to the class. You survive.', effect: (s) => skill(s, 'discipline', 15) } },
    { label: 'Admire from afar', text: 'Years of poetry nobody will ever read.', effect: (s) => skill(s, 'writing', 30) },
  ] },
  { id: 'detention', ages: [11, 15], text: 'You get detention for something you didn\'t do.', options: [
    { label: 'Argue your case', text: 'The head teacher believes you. Respect.', effect: (s) => skill(s, 'people', 20),
      risk: { chance: 0.5, text: 'Now it\'s two detentions.', effect: (s) => skill(s, 'discipline', 5) } },
    { label: 'Serve it quietly', text: 'An hour of staring at the clock.', effect: (s) => skill(s, 'discipline', 10) },
  ] },
  { id: 'garage_band', ages: [12, 16], text: 'Some kids from school want to start a band in a garage.', options: [
    { label: 'Join on guitar', text: 'Three chords and a terrible name. You love it.', effect: (s) => skill(s, 'guitar', 35) },
    { label: 'Join on drums', text: 'The neighbours hate you.', effect: (s) => skill(s, 'drums', 35) },
    { label: 'Be their manager', text: 'You book them a gig at the youth club.', effect: (s) => skill(s, 'leadership', 25) },
  ] },
  { id: 'channel', ages: [11, 16], text: 'You could start your own video channel.', options: [
    { label: 'Post every week', text: 'Two hundred subscribers! Mostly classmates.', effect: (s) => skill(s, 'content', 35) },
    { label: 'Post one, delete it', text: 'Nobody needs to see that. Ever.', effect: (s) => skill(s, 'content', 5) },
  ] },
  { id: 'smoke', ages: [12, 16], text: 'Behind the bike sheds, someone offers you a cigarette.', options: [
    { label: 'Say no', text: 'They shrug. Nobody really cares.', effect: (s) => skill(s, 'discipline', 10) },
    { label: 'Try one', text: 'You cough for five minutes. Never again.', effect: (s) => skill(s, 'people', 5) },
  ] },
  { id: 'graffiti', ages: [12, 16], text: 'Your friends want to spray-paint the old bridge at night.', options: [
    { label: 'Bring the paint', text: 'Your piece is still there years later.', effect: (s) => skill(skill(s, 'painting', 30), 'stealth', 10),
      risk: { chance: 0.25, text: 'Torches. Police. A caution and a very long talk at home.', effect: (s) => tag(family(s, -6), 'has_record') } },
    { label: 'Go home', text: 'You hear the sirens from your bedroom.', effect: same },
  ] },
  { id: 'volunteer', ages: [12, 17], text: 'The animal shelter needs volunteers on Saturdays.', options: [
    { label: 'Sign up', text: 'Muddy dogs and a very good feeling.', effect: (s) => skill(family(s, 2), 'people', 15) },
    { label: 'Saturdays are for sleeping', text: 'Fair.', effect: same },
  ] },
  // 15–17: almost grown-up.
  { id: 'job_16', ages: [15, 16], text: 'The café down the street needs a weekend helper.', options: [
    { label: 'Take the job', text: 'You save every cent. $300 by your birthday.', effect: (s) => skill(money(s, 300), 'cooking', 40) },
    { label: 'Enjoy your weekends', text: 'You only get to be sixteen once.', effect: (s) => family(s, 3) },
  ] },
  { id: 'school_track', ages: [14, 16], text: 'Time to pick your subjects for the last years of school.', options: [
    { label: 'Science and maths', text: 'Hard work, but doors open.', effect: (s) => skill(skill(s, 'tech', 30), 'discipline', 10) },
    { label: 'Languages and history', text: 'You discover you can really write.', effect: (s) => skill(s, 'writing', 35) },
    { label: 'Art, drama, music', text: 'Your parents worry. You\'ve never been happier.', effect: (s) => skill(skill(s, 'acting', 20), 'painting', 20) },
  ] },
  { id: 'exam_stress', ages: [15, 17], text: 'Final exams are in a month and you\'ve barely started.', options: [
    { label: 'Cram every night', text: 'You pass everything. You also sleep for a week.', effect: (s) => skill(s, 'discipline', 25) },
    { label: 'Wing it', text: 'You pass. Somehow.', effect: (s) => skill(s, 'people', 5),
      risk: { chance: 0.4, text: 'You fail two subjects and have to resit in summer.', effect: (s) => family(s, -3) } },
  ] },
  { id: 'school_dance', ages: [14, 17], text: 'The end-of-year dance.', options: [
    { label: 'Ask someone', text: 'They say yes! You dance terribly together.', effect: (s) => skill(s, 'people', 25),
      risk: { chance: 0.35, text: 'They\'re already going with someone. You go with your friends instead.', effect: (s) => skill(s, 'people', 10) } },
    { label: 'Go with friends', text: 'The best night of the year.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Skip it', text: 'Pizza and films at home. No regrets.', effect: (s) => family(s, 2) },
  ] },
  { id: 'driving', ages: [16, 17], text: 'Driving lessons cost money, but your uncle offers to teach you.', options: [
    { label: 'Learn and take the test', text: 'You pass on the first try.', effect: (s) => tag({ ...s, inventory: s.inventory.includes('driving_license') ? s.inventory : [...s.inventory, 'driving_license'] }, 'has_driving_license'),
      risk: { chance: 0.3, text: 'You fail on a roundabout. Next time, maybe.', effect: (s) => skill(s, 'discipline', 5) } },
    { label: 'Maybe later', text: 'The bus is fine. The bus is always fine.', effect: same },
  ] },
  { id: 'party', ages: [15, 17], text: 'Big party at a house whose parents are away. Everyone is going.', options: [
    { label: 'Go', text: 'Best night of the year.', effect: (s) => skill(s, 'people', 30),
      risk: { chance: 0.2, text: 'The police arrive. Your parents pick you up. Silence in the car.', effect: (s) => family(skill(s, 'people', 15), -4) } },
    { label: 'Stay home and study', text: 'You hear about it for weeks.', effect: (s) => skill(s, 'discipline', 20) },
  ] },
  { id: 'leaving_talk', ages: [16, 17], text: 'Your parent sits you down: "What do you want to do with your life?"', options: [
    { label: 'Big dreams', text: 'Famous, rich, both. They smile.', effect: (s) => family(s, 2) },
    { label: 'No idea', text: '"That\'s fine. Nobody does." It helps more than you expected.', effect: (s) => family(s, 4) },
    { label: 'Storm off', text: 'Why does everyone keep asking?', effect: (s) => family(s, -3) },
  ] },
];

export const fromBirthAvailable = (s: GameState) => !s.childhood;

/** Begin the childhood overlay at a given age. */
export function startChildhood(s: GameState, age: number): GameState {
  // A new life played from birth starts with nothing: what you leave home
  // with is what you saved as a kid. Heirs keep their inheritance.
  const fresh = s.generation === 1 && s.backgroundId !== 'heir';
  return { ...s, money: fresh ? 0 : s.money, childhood: { age, focus: {}, story: [], fresh } };
}

/** Pick a random moment for this age that hasn't happened yet (rarer ones have a lower weight). */
const momentFor = (age: number, seen: Set<string>, rng: Rng) => {
  const options = MOMENTS.filter((m) => age >= m.ages[0] && age <= m.ages[1] && !seen.has(m.id));
  const total = options.reduce((sum, m) => sum + (m.weight ?? 1), 0);
  let roll = rng.next() * total;
  for (const m of options) {
    roll -= m.weight ?? 1;
    if (roll < 0) return m;
  }
  return undefined;
};

/** Focuses you can pick at this age. */
export const focusesFor = (age: number) => FOCUSES.filter((f) => age >= f.minAge && age <= (f.maxAge ?? 99));

/** Live a year with this focus. Returns the state, maybe with a moment to answer. */
export function liveYear(s: GameState, focusId: string): GameState {
  const c = s.childhood;
  if (!c || c.moment) return s;
  // Uses the life's own random stream, so every playthrough gets different moments.
  const rng = new Rng(s.rngState);
  const focus = focusesFor(c.age).find((f) => f.id === focusId) ?? FOCUSES[0];
  let out = s;
  for (const [k, xp] of Object.entries(focus.skills)) out = skill(out, k, xp);
  if (focus.family) out = family(out, focus.family);
  if (focus.cash) out = money(out, focus.cash);
  // Trouble can catch up with you.
  if (focus.id === 'trouble' && rng.chance(0.2)) {
    out = tag(family(out, -10), 'has_record');
  }
  const text = focus.texts[rng.int(0, focus.texts.length - 1)];
  const seen = new Set(c.story.map((line) => line.split('|')[0]));
  const moment = momentFor(c.age, seen, rng)?.id;
  const nextFocus = { ...c.focus, [focus.id]: (c.focus[focus.id] ?? 0) + 1 };
  return {
    ...out,
    rngState: rng.state,
    childhood: { ...c, focus: nextFocus, story: [...c.story, `${focus.id}|Age ${c.age}: ${text}`], moment },
  };
}

/** Answer this year's moment, then the year is done. */
export function answerMoment(s: GameState, index: number): GameState {
  const c = s.childhood;
  const m = c?.moment ? MOMENTS.find((x) => x.id === c.moment) : undefined;
  if (!c || !m) return s;
  const option = m.options[index] ?? m.options[0];
  // A gamble can go the other way.
  const rng = new Rng(s.rngState);
  const outcome = option.risk && rng.chance(option.risk.chance) ? option.risk : option;
  const out = outcome.effect(s);
  return { ...out, rngState: rng.state, childhood: { ...c, moment: undefined, story: [...c.story, `${m.id}|   ${m.text} ${option.label}: ${outcome.text}`] } };
}

/** Next birthday. At 18 the childhood ends and real life begins. */
export function nextYear(s: GameState): GameState {
  const c = s.childhood;
  if (!c || c.moment) return s;
  // Childhood ends at the age this life starts (18 for an heir, 18–26 for a new life).
  // Pocket money from age 6: what you don't spend, you keep.
  const pocket = c.age >= 6 ? 15 : 0;
  if (c.age + 1 < s.startAge) return { ...s, money: s.money + pocket, childhood: { ...c, age: c.age + 1 } };
  return finishChildhood(s);
}

/** End the childhood. Skipping it gives a new life the normal $250 start. */
export function finishChildhood(s: GameState, skipped = false): GameState {
  const c = s.childhood;
  if (!c) return s;
  let out: GameState = { ...s, childhood: undefined };
  if (c.fresh && skipped) out = { ...out, money: START_MONEY };
  // Rags to riches: whatever you saved, you leave home with nothing.
  if (s.challenge === 'broke') out = { ...out, money: 0 };
  const most = Object.entries(c.focus).sort((a, b) => b[1] - a[1])[0];
  // Years of studying hard get you through high school.
  if ((c.focus.study ?? 0) >= 6) out = tag(out, 'has_diploma');
  const lines = [
    ...(c.fresh ? [`At ${s.startAge} you're out the door with $${out.money}: everything you saved growing up.`] : []),
    most ? `Looking back, your childhood was mostly ${FOCUSES.find((f) => f.id === most[0])?.label.toLowerCase()}.` : 'Your childhood went by in a blur.',
    ...((c.focus.study ?? 0) >= 6 ? ['All that studying paid off: you have your high school diploma. 🎓'] : []),
  ];
  // The intro said "You have $250"; make it match what you actually have.
  const log = out.log.map((e) => (e.text.startsWith('You have $') ? { ...e, text: e.text.replace(/\$\d[\d,]*/, `$${out.money}`) } : e));
  return { ...out, log: [...log, ...lines.map((text) => ({ day: out.day, hour: out.hour, text, kind: 'event' as const }))] };
}
