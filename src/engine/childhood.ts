// Playable childhood: the years before 18, one tap per year.
//
// The adult you'll play is already set up (an heir, or a new life about to be
// kicked out at 18). `state.childhood` is an overlay on top of it: every year
// you pick a focus and answer one moment from that age, and the results
// (skills, family closeness, traits, a diploma, a record, a best friend) are
// written straight onto that future adult. At 18 the overlay goes away and
// the normal game starts.

import { HOME_IF_CLOSENESS, moveInWithParents, PARENTS_BOARD, ROOM_TAGS } from './home';
import { withPhone } from './wazzapp';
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
  // More moments (v0.12.3).
  { id: 'peekaboo', ages: [0, 1], text: 'Grandpa plays peekaboo. Where did he go?!', options: [
    { label: 'Laugh until you hiccup', text: 'He does it forty more times.', effect: (s) => family(s, 3) },
    { label: 'Cry', text: 'He never does it again. You never forget it.', effect: same },
  ] },
  { id: 'baby_food', ages: [0, 1], text: 'Mashed broccoli on a tiny spoon is heading your way.', options: [
    { label: 'Open wide', text: 'A healthy eater. For now.', effect: (s) => skill(s, 'fitness', 5) },
    { label: 'Spit it at the wall', text: 'Abstract art, some would say.', effect: (s) => skill(s, 'painting', 10) },
    { label: 'Feed it to the dog', text: 'The dog loves you forever.', effect: (s) => skill(s, 'stealth', 10) },
  ] },
  { id: 'cardboard_box', ages: [1, 3], text: 'You get an expensive toy for your birthday. It came in a big cardboard box.', options: [
    { label: 'Play with the toy', text: 'Exactly as intended.', effect: same },
    { label: 'Play with the box', text: 'It is a car, a castle and a spaceship. For months.', effect: (s) => skill(s, 'handiwork', 15) },
  ] },
  { id: 'pots_pans', ages: [1, 3], text: 'You find the kitchen cupboard with the pots and pans.', options: [
    { label: 'Drum on everything', text: 'The neighbours knock on the wall.', effect: (s) => skill(s, 'drums', 20) },
    { label: 'Cook pretend soup', text: 'Everyone has to taste it. Delicious.', effect: (s) => skill(s, 'cooking', 15) },
  ] },
  { id: 'haircut', ages: [2, 5], text: 'You find the scissors.', options: [
    { label: 'Give yourself a haircut', text: 'The school photo that year is legendary.', effect: (s) => skill(s, 'people', 5) },
    { label: 'Give the cat a haircut', text: 'The cat has never forgiven you.', effect: (s) => skill(s, 'stealth', 5) },
    { label: 'Hand them to a grown-up', text: 'Good kid.', effect: (s) => family(s, 2) },
  ] },
  { id: 'potty', ages: [2, 3], text: 'Potty training. The big moment.', options: [
    { label: 'Nail it first try', text: 'A sticker chart full of gold stars.', effect: (s) => skill(s, 'discipline', 15) },
    { label: 'Not today', text: 'Or the next day. You get there.', effect: same },
  ] },
  { id: 'imaginary_friend', ages: [3, 6], text: 'You have a new best friend. Nobody else can see them.', options: [
    { label: 'Set a place at the table', text: 'Mum plays along. Dad is a bit worried.', effect: (s) => skill(s, 'writing', 20) },
    { label: 'Blame them for everything', text: '"Bob broke the vase." Bob is grounded.', effect: (s) => skill(s, 'acting', 15) },
  ] },
  { id: 'zoo', ages: [3, 7], text: 'A family day at the zoo.', options: [
    { label: 'Stare at the lions all day', text: 'You decide to be a lion when you grow up.', effect: (s) => family(s, 2) },
    { label: 'Get licked by a giraffe', text: 'Best day of your life so far.', effect: (s) => skill(s, 'people', 10) },
    { label: 'Climb the fence', text: 'You don\'t get far. A keeper has a word with your dad.', effect: (s) => skill(s, 'fitness', 10) },
  ] },
  { id: 'bike', ages: [4, 7], text: 'The stabilisers come off your bike.', options: [
    { label: 'Go, go, go!', text: 'Down the street on your own. Freedom.', effect: (s) => skill(s, 'fitness', 20),
      risk: { chance: 0.35, text: 'Straight into a hedge. Grazed knees, big smile.', effect: (s) => skill(s, 'fitness', 10) } },
    { label: 'Keep them on a bit longer', text: 'No rush.', effect: same },
  ] },
  { id: 'santa', ages: [5, 8], text: 'A kid at school says Santa isn\'t real.', options: [
    { label: 'Investigate', text: 'You find the presents in the attic. Case closed.', effect: (s) => skill(s, 'stealth', 15) },
    { label: 'Refuse to believe it', text: 'Two more magical Christmases.', effect: (s) => family(s, 3) },
  ] },
  { id: 'lemonade', ages: [5, 9], text: 'It\'s a hot summer. You could set up a lemonade stand.', options: [
    { label: 'Open for business', text: 'You sell out by lunch. $20 profit!', effect: (s) => skill(money(s, 20), 'people', 10),
      risk: { chance: 0.3, text: 'Two customers all day, both your grandparents. $2.', effect: (s) => money(s, 2) } },
    { label: 'Drink it all yourself', text: 'Sticky, but happy.', effect: same },
  ] },
  { id: 'spelling_bee', ages: [6, 10], text: 'You make it to the final of the school spelling bee. The word is "necessary".', options: [
    { label: 'N-E-C-E-S-S-A-R-Y', text: 'Champion! Your photo in the local paper.', effect: (s) => skill(s, 'writing', 30),
      risk: { chance: 0.4, text: 'One C, two S... no. Second place.', effect: (s) => skill(s, 'writing', 15) } },
  ] },
  { id: 'magic_trick', ages: [6, 11], text: 'You get a magic set for your birthday.', options: [
    { label: 'Practise every day', text: 'You can make a coin vanish. Everyone wants to see.', effect: (s) => skill(skill(s, 'acting', 15), 'stealth', 15) },
    { label: 'Lose the pieces', text: 'The rabbit was the first to go.', effect: same },
  ] },
  { id: 'snow_day', ages: [5, 12], text: 'A snow day! School is closed.', options: [
    { label: 'Build the biggest snowman', text: 'Taller than your dad.', effect: (s) => skill(s, 'handiwork', 10) },
    { label: 'Snowball war', text: 'The whole street joins in.', effect: (s) => friend(skill(s, 'fitness', 10), 'a snowball fight', 45) },
    { label: 'Stay in bed', text: 'Hot chocolate and cartoons.', effect: (s) => family(s, 2) },
  ] },
  { id: 'piano_recital', ages: [6, 12], text: 'Your first music recital. Grandma is in the front row.', options: [
    { label: 'Play your heart out', text: 'One wrong note. Nobody notices. Grandma cries.', effect: (s) => family(skill(s, 'singing', 15), 3) },
    { label: 'Fake being ill', text: 'You watch from the sofa, a bit ashamed.', effect: (s) => skill(s, 'acting', 10) },
  ] },
  { id: 'school_trip', ages: [7, 12], text: 'A school trip to the museum.', options: [
    { label: 'Read every sign', text: 'You come home talking about Egyptians for a week.', effect: (s) => skill(s, 'writing', 20) },
    { label: 'Sneak off from the group', text: 'You find the gift shop. And the exit alarm.', effect: (s) => skill(s, 'stealth', 15) },
    { label: 'Sit next to the new kid', text: 'You end up friends.', effect: (s) => friend(s, 'a school trip', 50) },
  ] },
  { id: 'robot_kit', ages: [8, 13], text: 'You find an old computer at the tip.', options: [
    { label: 'Bring it home and fix it', text: 'It boots! You are hooked.', effect: (s) => skill(s, 'tech', 35) },
    { label: 'Smash it for fun', text: 'Very satisfying.', effect: (s) => skill(s, 'fitness', 5) },
  ] },
  { id: 'neighbour_dog', ages: [8, 13], text: 'The old lady next door can\'t walk her dog any more.', options: [
    { label: 'Walk it for her', text: 'She pays you in biscuits and $5 a week.', effect: (s) => skill(money(s, 60), 'fitness', 10) },
    { label: 'Not your problem', text: 'The dog howls every night.', effect: same },
  ] },
  { id: 'tree_house', ages: [8, 12], text: 'You and your friends want to build a tree house.', options: [
    { label: 'Draw up a plan', text: 'It has two floors and a rope ladder.', effect: (s) => skill(skill(s, 'handiwork', 25), 'leadership', 10) },
    { label: 'Just start hammering', text: 'It collapses. Twice. Third time is a charm.', effect: (s) => skill(s, 'handiwork', 15) },
  ] },
  { id: 'sibling_fight', ages: [6, 13], text: 'You and your cousin both want the front seat. Every. Single. Time.', options: [
    { label: 'Call shotgun first', text: 'Rules are rules.', effect: (s) => skill(s, 'people', 5) },
    { label: 'Let them have it', text: 'Your parents notice. Extra dessert.', effect: (s) => family(s, 3) },
  ] },
  { id: 'hospital', ages: [6, 14], weight: 0.5, text: 'You get your appendix out. A week in hospital.', options: [
    { label: 'Charm the nurses', text: 'Extra jelly, every day.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Read everything', text: 'Twelve books in seven days.', effect: (s) => skill(s, 'writing', 20) },
  ] },
  { id: 'pocket_money', ages: [9, 13], text: 'You\'ve saved up some pocket money.', options: [
    { label: 'Keep saving', text: 'The piggy bank is getting heavy.', effect: (s) => skill(money(s, 30), 'discipline', 10) },
    { label: 'Spend it on sweets', text: 'A glorious afternoon. A stomach ache.', effect: same },
    { label: 'Buy a gift for mum', text: 'She keeps it forever.', effect: (s) => family(s, 4) },
  ] },
  { id: 'sleepwalk', ages: [7, 12], weight: 0.6, text: 'You wake up in the garden. In your pyjamas. At 3 am.', options: [
    { label: 'Tell your parents', text: 'They put a bell on your door.', effect: (s) => family(s, 2) },
    { label: 'Keep it a secret', text: 'You never find out where you were going.', effect: (s) => skill(s, 'stealth', 10) },
  ] },
  { id: 'class_rep', ages: [10, 14], text: 'Elections for class representative.', options: [
    { label: 'Run with big promises', text: 'Longer breaks for everyone! You win by a landslide.', effect: (s) => skill(skill(s, 'leadership', 25), 'people', 10),
      risk: { chance: 0.4, text: 'You lose to the popular kid by two votes.', effect: (s) => skill(s, 'leadership', 10) } },
    { label: 'Vote for your friend', text: 'They win. You are their right hand.', effect: (s) => skill(s, 'people', 10) },
  ] },
  { id: 'cooking_dinner', ages: [10, 15], text: 'Your parents are working late. You\'re in charge of dinner.', options: [
    { label: 'Follow a recipe', text: 'Spaghetti bolognese. They ask for it again.', effect: (s) => family(skill(s, 'cooking', 25), 2) },
    { label: 'Improvise', text: 'Something brown. It\'s edible, technically.', effect: (s) => skill(s, 'cooking', 10),
      risk: { chance: 0.25, text: 'The smoke alarm goes off. Takeaway it is.', effect: (s) => skill(s, 'cooking', 5) } },
  ] },
  { id: 'fight_friend', ages: [10, 15], text: 'You and your best friend have a huge falling out.', options: [
    { label: 'Apologise first', text: 'Friends again by Monday.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Wait for them', text: 'Three weeks of silence. Then they crack.', effect: (s) => skill(s, 'discipline', 10) },
    { label: 'Find new friends', text: 'You move on. Mostly.', effect: (s) => friend(s, 'secondary school', 45) },
  ] },
  { id: 'braces', ages: [11, 14], text: 'You need braces. Metal ones.', options: [
    { label: 'Smile anyway', text: 'Confidence is everything.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Never smile again', text: 'For two years, at least.', effect: (s) => skill(s, 'writing', 10) },
  ] },
  { id: 'stage_dive', ages: [11, 15], text: 'Your parents won\'t let you go to your first concert.', options: [
    { label: 'Climb out the window', text: 'The best gig ever. Home before anyone notices.', effect: (s) => skill(s, 'stealth', 20),
      risk: { chance: 0.4, text: 'Dad is waiting in the kitchen when you climb back in.', effect: (s) => family(s, -5) } },
    { label: 'Ask again next year', text: 'They say yes, and drive you there.', effect: (s) => family(s, 3) },
  ] },
  { id: 'sports_final', ages: [10, 15], text: 'The school team is in the final. The coach puts you in for the last minute.', options: [
    { label: 'Go for goal', text: 'It goes in! Carried off the pitch on shoulders.', effect: (s) => skill(skill(s, 'fitness', 25), 'people', 15),
      risk: { chance: 0.5, text: 'Over the bar. You lose 1–0. Nobody blames you. Much.', effect: (s) => skill(s, 'fitness', 15) } },
    { label: 'Pass to the star player', text: 'They score. You get the assist.', effect: (s) => skill(s, 'people', 10) },
  ] },
  { id: 'first_kiss', ages: [13, 16], text: 'Spin the bottle at a birthday party. It points at you.', options: [
    { label: 'Go for it', text: 'Awkward, sweet, over in a second.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Run to the toilet', text: 'You hide there for twenty minutes.', effect: (s) => skill(s, 'stealth', 5) },
  ] },
  { id: 'phone_confiscated', ages: [12, 16], text: 'Your phone goes off in class. The teacher holds out her hand.', options: [
    { label: 'Hand it over', text: 'You get it back on Friday.', effect: (s) => skill(s, 'discipline', 10) },
    { label: '"It was my mum!"', text: 'She lets it go. You\'re a good liar.', effect: (s) => skill(s, 'acting', 15),
      risk: { chance: 0.4, text: 'She calls your mum. It was not your mum.', effect: (s) => family(s, -3) } },
  ] },
  { id: 'hair_dye', ages: [13, 17], text: 'You want to dye your hair bright blue.', options: [
    { label: 'Do it', text: 'You look incredible. The school disagrees.', effect: (s) => skill(s, 'people', 15) },
    { label: 'Ask first', text: 'They say "after your exams". Fair deal.', effect: (s) => family(s, 2) },
  ] },
  { id: 'babysit', ages: [13, 17], text: 'The neighbours need a babysitter on Friday nights.', options: [
    { label: 'Take it', text: 'Easy money. The kids adore you.', effect: (s) => skill(money(s, 120), 'people', 10) },
    { label: 'Friday is for friends', text: 'Priorities.', effect: (s) => skill(s, 'people', 5) },
  ] },
  { id: 'online_stranger', ages: [12, 16], text: 'Someone you met in a game asks for your address "to send you a present".', options: [
    { label: 'Block them', text: 'Smart move. You tell your parents too.', effect: (s) => family(skill(s, 'tech', 10), 3) },
    { label: 'Ignore it', text: 'They stop asking.', effect: same },
  ] },
  { id: 'big_sale', ages: [13, 17], text: 'You could sell your old stuff online.', options: [
    { label: 'Sell everything', text: 'Old toys, games, clothes. $150!', effect: (s) => skill(money(s, 150), 'people', 10) },
    { label: 'Keep it for memories', text: 'Your future kids might want it.', effect: (s) => family(s, 1) },
  ] },
  { id: 'teacher_mentor', ages: [13, 17], text: 'A teacher says you have real talent and offers extra lessons.', options: [
    { label: 'Yes, please', text: 'She changes your life. You\'ll thank her one day.', effect: (s) => skill(skill(s, 'writing', 20), 'discipline', 15) },
    { label: 'Too much effort', text: 'You wonder about it sometimes.', effect: same },
  ] },
  { id: 'festival', ages: [15, 17], text: 'Your friends are going to a music festival. Three days, tents, mud.', options: [
    { label: 'Go', text: 'Three days without a shower. Best weekend ever.', effect: (s) => friend(skill(s, 'people', 20), 'a festival', 50) },
    { label: 'Stay home', text: 'You follow it all through their stories.', effect: same },
  ] },
  { id: 'gap_plan', ages: [16, 17], text: 'Your friends are planning to go travelling after school.', options: [
    { label: 'Start saving for it', text: 'Every spare cent goes into the travel fund.', effect: (s) => skill(money(s, 100), 'discipline', 10) },
    { label: 'You\'d rather start working', text: 'Somebody has to be sensible.', effect: (s) => skill(s, 'discipline', 15) },
  ] },
  { id: 'first_car', ages: [17, 17], text: 'Your uncle sells you his old car for $1. It barely runs.', options: [
    { label: 'Fix it up', text: 'You learn a lot about engines. It runs!', effect: (s) => skill(s, 'handiwork', 35) },
    { label: 'Sell it for parts', text: '$200. Not bad for a dollar.', effect: (s) => money(s, 200) },
  ] },
  { id: 'last_day', ages: [17, 17], text: 'Your last day of school. Everyone signs each other\'s shirts.', options: [
    { label: 'Make a speech', text: 'People laugh, then cry. You\'re a natural.', effect: (s) => skill(skill(s, 'people', 20), 'leadership', 15) },
    { label: 'Slip away quietly', text: 'You take one last look at the playground.', effect: (s) => skill(s, 'writing', 10) },
    { label: 'Prank the school', text: 'A thousand balloons in the hall. Legends.', effect: (s) => skill(s, 'stealth', 20),
      risk: { chance: 0.3, text: 'The head teacher catches you. You still graduate. Barely.', effect: (s) => family(s, -2) } },
  ] },
  // 18+: some lives stay at home a few more years before they start.
  { id: 'still_home', ages: [18, 25], text: 'You\'re still living with your parents. Mum hints that your room would make a great office.', options: [
    { label: 'Pay rent at home', text: '$50 a month. Everyone feels better about it.', effect: (s) => family(money(s, -50), 4) },
    { label: 'Pretend not to hear', text: 'The hints get less subtle.', effect: (s) => family(s, -2) },
  ] },
  { id: 'odd_jobs', ages: [18, 25], text: 'A friend\'s dad needs help moving furniture all weekend.', options: [
    { label: 'Help out', text: 'Sore back, $120 cash.', effect: (s) => skill(money(s, 120), 'fitness', 10) },
    { label: 'Pass', text: 'Your back thanks you.', effect: same },
  ] },
  { id: 'night_course', ages: [18, 25], text: 'There\'s a cheap evening course at the community centre.', options: [
    { label: 'Computers', text: 'You finally learn to type properly.', effect: (s) => skill(s, 'tech', 25) },
    { label: 'Cooking', text: 'You can make a real risotto now.', effect: (s) => skill(s, 'cooking', 25) },
    { label: 'Public speaking', text: 'Terrifying, then thrilling.', effect: (s) => skill(s, 'people', 25) },
  ] },
  { id: 'reunion', ages: [19, 25], text: 'A school reunion. Everyone seems to be doing better than you.', options: [
    { label: 'Exaggerate a little', text: '"I\'m in business." Technically true.', effect: (s) => skill(s, 'acting', 15) },
    { label: 'Be honest', text: 'Turns out, nobody has it figured out.', effect: (s) => friend(s, 'a school reunion', 45) },
  ] },
  { id: 'gap_year_trip', ages: [18, 25], text: 'Cheap flights for a backpacking trip.', options: [
    { label: 'Go', text: 'Hostels, trains, strangers who become friends. $300 lighter.', effect: (s) => skill(money(s, -300), 'people', 30) },
    { label: 'Save the money', text: 'One day.', effect: (s) => skill(s, 'discipline', 10) },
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

/** A new life can stay at home after 18 and decide when to move out, up to this age. */

/** Old enough to choose to leave home (new lives only; heirs grow up until their start age). */
export const canMoveOut = (s: GameState) => !!s.childhood?.fresh && s.childhood.age >= 18;

/** The age this childhood ends at if you keep pressing "Next birthday". */
export const childhoodEnd = (s: GameState) => (s.childhood?.fresh ? 18 : s.startAge);

/** Next birthday. Heirs: at their start age real life begins. New lives: you decide when to move out. */
export function nextYear(s: GameState): GameState {
  const c = s.childhood;
  if (!c || c.moment) return s;
  // Pocket money from age 6; living at home after 18 you save a bit more from odd jobs.
  const pocket = c.age >= 18 ? 100 : c.age >= 6 ? 15 : 0;
  if (c.fresh) {
    // At 18 adult life starts (at home with your parents, see finishChildhood).
    if (c.age >= 18) return moveOut(s);
    return { ...s, money: s.money + pocket, childhood: { ...c, age: c.age + 1 } };
  }
  if (c.age + 1 < s.startAge) return { ...s, money: s.money + pocket, childhood: { ...c, age: c.age + 1 } };
  return finishChildhood(s);
}

/** Leave home now: real life starts at your current age. */
export function moveOut(s: GameState): GameState {
  const c = s.childhood;
  if (!c || c.moment || !c.fresh || c.age < 18) return s;
  return finishChildhood({ ...s, startAge: c.age });
}

/** End the childhood. Skipping it gives a new life the normal $250 start. */
export function finishChildhood(s: GameState, skipped = false): GameState {
  const c = s.childhood;
  if (!c) return s;
  // Out the door with your phone, whatever happened growing up (an old one of your parents' if need be).
  let out: GameState = withPhone({ ...s, childhood: undefined });
  // A new life that skips leaves at 18 (or right now, if already older) with the normal start money.
  if (c.fresh && skipped) out = { ...out, money: Math.max(START_MONEY, s.money), startAge: Math.max(18, c.age) };
  // Rags to riches: whatever you saved, you leave home with nothing.
  if (s.challenge === 'broke') out = { ...out, money: 0 };
  const most = Object.entries(c.focus).sort((a, b) => b[1] - a[1])[0];
  // Years of studying hard get you through high school.
  if ((c.focus.study ?? 0) >= 6) out = tag(out, 'has_diploma');
  // A new life starts adult life at home ($50 a week), unless it's Rags to
  // riches or you grew up so far apart from your parents that they won't have you.
  const parent = out.people.filter((p) => p.role === 'parent').sort((a, b) => b.closeness - a.closeness)[0];
  const home = c.fresh && s.challenge !== 'broke' && !!parent && parent.closeness >= HOME_IF_CLOSENESS;
  if (c.fresh) {
    out = home
      ? moveInWithParents(out)
      : {
          ...out,
          tags: out.tags.filter((t) => !ROOM_TAGS.includes(t) && t !== 'lives_with_parent'),
          bills: out.bills.filter((b) => b.id !== 'board'),
        };
  }
  const lines = [
    ...(c.fresh
      ? [
          home
            ? `At ${out.startAge} you have $${out.money} saved and your phone, and you still live with your parents ($${PARENTS_BOARD} a week). Moving out is up to you.`
            : `At ${out.startAge} you're out the door with $${out.money} (everything you saved growing up) and your phone.`,
        ]
      : []),
    most ? `Looking back, your childhood was mostly ${FOCUSES.find((f) => f.id === most[0])?.label.toLowerCase()}.` : 'Your childhood went by in a blur.',
    ...((c.focus.study ?? 0) >= 6 ? ['All that studying paid off: you have your high school diploma. 🎓'] : []),
  ];
  // The intro said "You have $250"; make it match what you actually have.
  const log = out.log.map((e) => (e.text.startsWith('You have $') ? { ...e, text: e.text.replace(/\$\d[\d,]*/, `$${out.money}`) } : e));
  return { ...out, log: [...log, ...lines.map((text) => ({ day: out.day, hour: out.hour, text, kind: 'event' as const }))] };
}
