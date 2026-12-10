// What people say on Wazzapp. Every line comes with answers that fit it, so
// a chat reads like a real conversation instead of random lines.
//
//   INCOMING   texts they send you (by role), each with replies you can send
//   OPENERS    the first text from a new Spark match
//   EXCHANGES  "Send a message": what you say, by where you stand with them,
//              and what they answer to exactly that

import type { PersonRole } from './types';

export interface Line {
  text: string;
  /** What you answer to this (one is picked when you tap Reply). */
  replies: string[];
}

export interface Exchange {
  you: string;
  /** Their answer to what you said. */
  they: string[];
}

export const INCOMING: Partial<Record<PersonRole, Line[]>> = {
  parent: [
    { text: 'Did you eat something today?', replies: ['Yes! 😅', 'Just had dinner, don\'t worry', 'Eating right now!'] },
    { text: 'Call your mother once in a while. Love you.', replies: ['Love you too ❤️', 'I will, promise!', 'Haha ok ok ❤️'] },
    { text: 'Saw this in the paper and thought of you.', replies: ['Haha that\'s so me', 'Aw thanks for thinking of me', 'Send a photo of it!'] },
    { text: 'Your father fixed the gutter. Only took him three weekends.', replies: ['Hahaha tell him well done', 'Only three? Record time 😂', 'Proud of him lol'] },
    { text: 'Are you sleeping enough? You sounded tired.', replies: ['I\'m fine, really', 'Bit busy, but ok ❤️', 'I\'ll go to bed early tonight'] },
    { text: 'Sunday dinner, if you want. No pressure. (There is pressure.)', replies: ['I\'ll be there 😄', 'Haha I feel the pressure. Yes!', 'Can\'t this week, next one?'] },
  ],
  sibling: [
    { text: 'remember when we set the kitchen on fire lol', replies: ['WE? that was all you', 'mom still brings it up 😂', 'best day of my life'] },
    { text: 'mom is asking about you again', replies: ['tell her I\'m alive 😅', 'ugh I\'ll text her', 'what did you tell her'] },
    { text: 'you coming home for the holidays or what', replies: ['obviously', 'maybe, depends on work', 'only if you cook'] },
    { text: 'need advice. call me when you can', replies: ['what happened? call you tonight', 'uh oh. here for you', 'on it, give me an hour'] },
    { text: 'look at this dog 🐶', replies: ['I NEED HIM', 'cutest thing I\'ve ever seen', 'adopt him immediately'] },
    { text: 'guess who got a parking ticket. me. it was me', replies: ['hahaha classic', 'how much??', 'dad is going to love this'] },
  ],
  grandparent: [
    { text: 'Hello dear this is Grandma. Is this how you send a message', replies: ['Yes Grandma, it works! ❤️', 'Hi Grandma!! You did it 😄', 'Perfect! Love you'] },
    { text: 'I knitted you something. Come pick it up.', replies: ['Aw thank you! ❤️', 'You\'re the best', 'I\'ll come by soon!'] },
    { text: 'Are you eating enough? You looked thin.', replies: ['I\'m eating plenty, promise', 'Only your cooking counts 😄', 'Haha I\'m fine ❤️'] },
    { text: 'The neighbour\'s cat is in my garden again.', replies: ['Haha the cat loves you', 'Give it some milk 😄', 'Classic cat'] },
  ],
  friend: [
    { text: 'drinks this week?', replies: ['yes!! friday?', 'always', 'can\'t this week, next one?'] },
    { text: 'you alive? 👀', replies: ['barely 😅', 'yes sorry, crazy week', 'alive and well!'] },
    { text: 'I just saw your ex at the supermarket 😬', replies: ['noooo 😬', 'did they see you?', 'I don\'t want to know'] },
    { text: 'check this out 😂😂', replies: ['😂😂😂', 'I can\'t breathe', 'why is this so funny'] },
    { text: 'bored. entertain me', replies: ['knock knock', 'same tbh', 'go for a walk lol'] },
    { text: 'ok I need to tell you something but not over text', replies: ['you can\'t just say that 😳', 'call me NOW', 'ok now I\'m scared'] },
    { text: 'happy random tuesday', replies: ['happy random tuesday to you too', 'haha ❤️', 'best kind of tuesday'] },
  ],
  dating: [
    { text: 'had fun last time 😊', replies: ['me too 😊', 'we should do it again', 'yeah, I really did'] },
    { text: 'thinking about you', replies: ['same here 😊', 'stop it, I\'m blushing', 'good thoughts I hope'] },
    { text: 'when can I see you again?', replies: ['this weekend?', 'soon! I\'ll plan something', 'tomorrow? 😄'] },
    { text: 'what are you up to?', replies: ['just relaxing, you?', 'thinking about you, honestly', 'work, as usual'] },
  ],
  partner: [
    { text: 'thinking about you ❤️', replies: ['❤️❤️', 'thinking about you too', 'miss you'] },
    { text: 'what do you want for dinner?', replies: ['pasta?', 'surprise me', 'pizza night!'] },
    { text: 'miss you', replies: ['miss you more', 'see you tonight ❤️', 'come over?'] },
    { text: 'can\'t stop smiling today 😊', replies: ['why? 😄', 'love that ❤️', 'keep smiling'] },
    { text: 'home late tonight, don\'t wait up', replies: ['ok, be safe ❤️', 'I\'ll leave you some food', 'boo. ok'] },
  ],
  spouse: [
    { text: 'can you pick up milk on the way home?', replies: ['on it 🥛', 'sure, anything else?', 'already got it 😎'] },
    { text: 'love you ❤️', replies: ['love you too ❤️', 'more ❤️', '❤️❤️❤️'] },
    { text: 'what do you want for dinner?', replies: ['your lasagna? 🥺', 'let\'s order in', 'I\'ll cook tonight'] },
    { text: 'the kids are asking for you', replies: ['tell them I\'ll be home soon', 'give them a hug from me', 'on my way'] },
    { text: 'home late tonight, don\'t wait up', replies: ['ok, drive safe ❤️', 'I\'ll keep dinner warm', 'boo. ok ❤️'] },
  ],
  child: [
    { text: 'can I go to a sleepover friday', replies: ['whose house?', 'yes, if your homework is done', 'ok, but call me'] },
    { text: 'can you pick me up', replies: ['on my way', 'where are you?', 'give me 20 minutes'] },
    { text: 'I got a B+ on my test!!', replies: ['so proud of you!! 🎉', 'amazing! ice cream later?', 'that\'s my kid ❤️'] },
    { text: 'we need more cereal', replies: ['I\'ll get some', 'already?!', 'on the list'] },
    { text: 'can I have 5 dollars', replies: ['what for? 😄', 'if you do the dishes', 'ok, just this once'] },
  ],
  ex: [
    { text: 'hey. just wanted to say hi.', replies: ['hi. hope you\'re well', 'hey', 'oh. hi'] },
    { text: 'do you still have my hoodie', replies: ['...maybe', 'I\'ll drop it off', 'what hoodie 😇'] },
    { text: 'saw something that reminded me of you', replies: ['oh?', 'good or bad? 😅', 'hope you\'re doing ok'] },
  ],
  roommate: [
    { text: 'who ate my leftovers', replies: ['...the cat?', 'sorry!! I\'ll buy you dinner', 'not me 😇'] },
    { text: 'the landlord came by', replies: ['what did he want?', 'uh oh', 'did he fix the heater?'] },
    { text: 'we\'re out of toilet paper 🧻', replies: ['I\'ll get some', 'not again 😩', 'on it'] },
    { text: 'having a few people over tonight, ok?', replies: ['sure, save me a drink', 'how many is "a few"? 😅', 'ok, keep it down after 11'] },
  ],
  rival: [
    { text: 'Saw your numbers this week. Cute. 😏', replies: ['Wait for next week 😏', 'At least I don\'t steal credit', '👍'] },
    { text: 'Boss wants to see us both tomorrow. Good luck.', replies: ['You\'ll need it more', 'Thanks, you too', 'See you there'] },
  ],
};

/** A friend asking to borrow money (they answer to "send" or "no" themselves). */
export const ASK_TEXT = (asks: number) => `any chance you can spot me $${asks} till payday? 🙏`;

/** The first text from a new Spark match. */
export const OPENERS: Line[] = [
  { text: 'hey 👋', replies: ['hey! 👋 how\'s your day?', 'hi! nice to match 😄', 'hey you'] },
  { text: 'hi! your profile made me laugh', replies: ['haha good, that was the plan 😄', 'glad someone gets my humour', 'thank you! yours was cute too'] },
  { text: 'so... what\'s your go-to karaoke song?', replies: ['bohemian rhapsody, obviously', 'I\'m not telling you yet 😏', 'something embarrassing. you?'] },
  { text: 'ok you seem fun. hi', replies: ['I am fun. hi 😄', 'you seem fun too', 'hi! good first impression then'] },
  { text: 'finally, someone normal 😅', replies: ['haha don\'t speak too soon', 'right?? it\'s rough out here', 'normal-ish 😄'] },
];

/** Where you stand with someone decides what "Send a message" says. */
export type ChatContext =
  | 'match' // a Spark match you haven't been out with yet
  | 'dating'
  | 'partner'
  | 'spouse'
  | 'parent'
  | 'grandparent'
  | 'sibling'
  | 'child'
  | 'roommate'
  | 'friend' // seen them lately
  | 'catchup'; // haven't seen them in a while

export const EXCHANGES: Record<ChatContext, Exchange[]> = {
  match: [
    { you: 'So what do you do for fun?', they: ['Honestly? Cooking and bad movies 😄', 'Long walks and longer naps', 'Concerts, mostly. You?'] },
    { you: 'How\'s your week going?', they: ['Better now 😊', 'Busy! But good. Yours?', 'Survivable 😅'] },
    { you: 'Coffee sometime? ☕', they: ['I\'d like that 😊', 'Only if you\'re buying 😄', 'Yes! Ask me properly 😉'] },
    { you: 'Ok, important question: pineapple on pizza?', they: ['Absolutely yes', 'This could end things 😂', 'Only on Fridays'] },
  ],
  dating: [
    { you: 'Had a great time last time 😊', they: ['Me too! When\'s the next one?', 'Same 😊', 'Can\'t stop thinking about it'] },
    { you: 'What are you up to?', they: ['Thinking about you, honestly', 'Nothing much, you?', 'Work. Save me 😅'] },
    { you: 'Free this week?', they: ['For you? Yes 😊', 'Thursday works!', 'Let me check... yes!'] },
  ],
  partner: [
    { you: 'Thinking about you ❤️', they: ['❤️❤️', 'Same here', 'Come over tonight?'] },
    { you: 'Can\'t wait to see you', they: ['Me neither ❤️', 'Soon!', 'Counting the hours'] },
    { you: 'What are you up to?', they: ['Missing you', 'Work, ugh', 'Just got home, you?'] },
  ],
  spouse: [
    { you: 'Love you ❤️', they: ['Love you too ❤️', 'More ❤️', 'What did you break? 😂'] },
    { you: 'Need anything from the store?', they: ['Milk and bread please', 'Chocolate. Lots.', 'We\'re good, thanks!'] },
    { you: 'Thinking about you', they: ['Come home soon ❤️', 'Same ❤️', 'The kids say hi'] },
  ],
  parent: [
    { you: 'Hey! How are you doing?', they: ['So good to hear from you! ❤️', 'We\'re fine. Are you eating well?', 'All good here. Call us sometime too!'] },
    { you: 'Thinking of you ❤️', they: ['Aw, thinking of you too ❤️', 'You made my day', 'Love you, kiddo'] },
    { you: 'Just checking in. All good here.', they: ['Good! Proud of you', 'Glad to hear it ❤️', 'Come for dinner soon?'] },
    { you: 'Miss your cooking 😅', they: ['Sunday, 6 o\'clock. Be there.', 'Ha! Come home then', 'I\'ll make your favourite'] },
  ],
  grandparent: [
    { you: 'Hi! How are you feeling?', they: ['Oh how lovely, dear ❤️', 'My knees are fine, thank you for asking.', 'Better now that you wrote'] },
    { you: 'Thinking of you ❤️', they: ['You\'re a sweetheart', 'Come visit your old gran soon.', '❤️ (Grandpa says hi)'] },
    { you: 'Hope the garden is doing well 🌷', they: ['The roses are beautiful this year', 'The cat ruined the tulips again', 'Come see it!'] },
  ],
  sibling: [
    { you: 'yo what\'s up', they: ['nothing much, you?', 'surviving', 'just watching tv'] },
    { you: 'remember that time... 😂', they: ['NO. we don\'t talk about that', 'hahaha yes', 'which time 😂'] },
    { you: 'call mom btw', they: ['YOU call mom', 'I did yesterday 😇', 'ugh fine'] },
  ],
  child: [
    { you: 'How was school today?', they: ['fine', 'good! we had pizza', 'boring 😩'] },
    { you: 'Proud of you ❤️', they: ['love you too', 'why? what did I do 😄', '❤️'] },
    { you: 'Dinner at 7, ok?', they: ['ok', 'can we have pizza?', 'can my friend come?'] },
  ],
  roommate: [
    { you: 'Need anything from the store?', they: ['toilet paper. always toilet paper', 'milk pls', 'nah thanks!'] },
    { you: 'Movie night tonight?', they: ['yes! I\'ll make popcorn', 'can\'t, but tomorrow?', 'only if I pick'] },
  ],
  friend: [
    { you: 'What\'s up?', they: ['nothing much, you?', 'just chilling', 'work, ugh'] },
    { you: 'Drinks this week?', they: ['yes!! friday?', 'always', 'next week, I\'m broke 😅'] },
    { you: 'Saw this and thought of you 😂', they: ['😂😂 so true', 'why is this literally me', 'hahaha stop'] },
  ],
  catchup: [
    { you: 'Long time no see 😄 How are you?', they: ['I know! It\'s been ages. All good, you?', 'Haha I thought you forgot me', 'Good to hear from you! Let\'s catch up soon'] },
    { you: 'Hey stranger! What\'s new?', they: ['So much! Coffee soon?', 'Not much honestly, you?', 'Look who\'s back 😄'] },
  ],
};
