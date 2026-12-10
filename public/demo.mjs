export const starters = {
  music: 'Plan a 14-day campaign for my Punjabi indie-pop single. Give me a Spotify-focused release plan, three short video ideas, and one caption I can post.',
  launch: 'Help me launch a service business in 30 days. Give me a way to validate demand, price my first offer, and get three customers.',
  goal: 'I want to finish a project I’ve been putting off. Help me define the outcome, build a one-week action plan, and choose what to do today.'
};

const plans = {
  music: {
    kai: '### AJ · Strategy\nPick one audience and one action. For a single, start with listeners who already follow adjacent artists and use Spotify saves as your primary signal. Track link clicks and saves by channel.\n1. Days 1–5: test two hooks organically.\n2. Days 6–10: post the better hook and pitch creator collaborations.\n3. Days 11–14: publish behind-the-scenes material and review results.',
    mira: '### eONE · Creative\n1. Film a 10-second chorus clip that opens on the strongest lyric.\n2. Show the moment that inspired the song with a cut into the hook.\n3. Ask collaborators to make their own transition into the chorus.\nCaption draft: “Some feelings only make sense with the volume up. If this one finds you at the right time, save it on Spotify.”',
    eva: '### eTWO · Operations\nMake a release sheet with columns for asset, owner, publish date, link, and result. Set up a smart link and test it on mobile. Tag each channel. On day 7, compare clicks and saves, then put the second week’s effort behind the winning creative.'
  },
  launch: {
    kai: '### AJ · Strategy\nChoose one customer segment with an expensive recurring problem. Talk to five prospects before building. Define one paid pilot with a clear outcome and a fixed scope. Price it against the value of the outcome and the hours you can afford to spend.',
    mira: '### eONE · Creative\nStart with a one-page offer. Draft: “I help [customer] achieve [outcome] in [time] by [method]. The pilot includes [deliverables]. Would you like to see what this would look like for your business?”',
    eva: '### eTWO · Operations\n1. Week 1: interview prospects and record their exact wording.\n2. Week 2: send 15 personalized messages with one clear call to action.\n3. Week 3: run discovery calls and send scoped proposals.\n4. Week 4: onboard up to three pilots and log what each one takes to deliver.'
  },
  goal: {
    kai: '### AJ · Strategy\nWrite the outcome as one measurable sentence with a deadline. List the biggest constraint and choose a smaller version you can finish this week. Define what someone would be able to see, test, or review when it is done.',
    mira: '### eONE · Creative\nDraft a one-page brief with four lines: “I’m making…”, “It’s for…”, “The first version includes…”, and “I’ll know it works when…”. Fill those in before polishing the idea.',
    eva: '### eTWO · Operations\n1. Today: block 25 minutes and start the smallest deliverable.\n2. Midweek: put a rough version in front of one reviewer.\n3. End of week: ship the useful version, log the result, and schedule the next checkpoint.'
  }
};

export function demoReply({ messages, agent }) {
  const brief = messages.find(({ role }) => role === 'user').content;
  const latest = messages.at(-1).content;
  const type = /\b(song|single|spotify|music|artist|album|release)\b/i.test(brief) ? 'music'
    : /\b(business|customer|service|offer|startup|pricing)\b/i.test(brief) ? 'launch' : 'goal';
  const sections = agent === 'team' ? Object.values(plans[type]) : [plans[type][agent]];
  const isFollowup = messages.filter(({ role }) => role === 'user').length > 1;
  const next = {
    team: 'Choose one result from the plan and set aside 25 minutes to start it.',
    kai: 'Write your success metric and the date you will review it.',
    mira: 'Replace the placeholders in the draft and read it aloud once.',
    eva: 'Give the first task an owner and a deadline.'
  };
  return [
    isFollowup ? 'This offline example turns your topic into a checklist you can adapt.' : 'Here is a starting plan you can adapt.',
    ...sections,
    '### Your next move',
    next[agent],
    isFollowup ? 'Working note: ' + latest.slice(0, 240) : ''
  ].filter(Boolean).join('\n\n');
}
