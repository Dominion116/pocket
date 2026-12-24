import type { IconName } from '../components/ui';
type Question = { q: string; options: string[]; right: number; why: string };
export type Lesson = { id: string; title: string; icon: IconName; color: string; intro: string[]; example: string; tip: string; questions: Question[] };
/** The contracts keep a hash of the right answers, so the order of the questions and options must not change here. */
export const lessons: Lesson[] = [
  { id: 'needs', title: 'Needs and wants', icon: 'list', color: 'var(--art-sky)',
    intro: ['A need is something you cannot do without, such as food or a school book.', 'A want is something you would enjoy, such as a game. Wants are fine, but needs come first.'],
    example: "Zola has $6. The bus home costs $2, and a comic costs $5. Zola pays for the bus first and starts saving the other $4 for the comic.",
    tip: "Before you buy something, ask yourself what would happen if you waited a week.",
    questions: [
      { q: 'Which of these is a need?', options: ['A new game', 'Lunch at school', 'A second pair of headphones'], right: 1, why: 'Food is something your body cannot do without.' },
      { q: 'You have $5 and need a $4 notebook. You also want $3 stickers. What comes first?', options: ['The stickers', 'The notebook', 'Half of each'], right: 1, why: 'The notebook is a need, so it comes first. You can save for the stickers.' },
      { q: 'Is it wrong to buy something you want?', options: ['Yes, always.', 'No, once your needs are covered.', 'Only on weekends.'], right: 1, why: 'Spending on wants is fine when your needs are already covered.' },
    ] },
  { id: 'saving', title: 'Saving for later', icon: 'flag', color: 'var(--art-leaf)',
    intro: ['Saving means keeping some money now so that you can use it later.', 'Small amounts add up when you save them often.'],
    example: "Kwame puts $3 into a goal every Friday. After one month the goal has $12, and after three months it has about $39.",
    tip: "Move a little into a goal on the day your allowance arrives.",
    questions: [
      { q: 'You save $2 every week. How much will you have after 5 weeks?', options: ['$7', '$10', '$25'], right: 1, why: 'Five weeks of $2 makes $10.' },
      { q: 'Which plan makes saving easier?', options: ['Save whatever is left at the end.', 'Save a little as soon as money arrives.', 'Wait until you are older.'], right: 1, why: 'Money that is set aside first is harder to spend by accident.' },
      { q: 'Why does a Pocket goal stay locked?', options: ['It helps you keep your promise to yourself.', 'The money has been lost.', 'It is a punishment.'], right: 0, why: 'The lock helps you wait until you reach the amount you chose.' },
    ] },
  { id: 'scams', title: 'Spotting a scam', icon: 'lock', color: '#ff8a66',
    intro: ['A scam is a trick that somebody uses to take your money.', 'Scams often promise something amazing and tell you to hurry.'],
    example: "Lina gets a message that says, “You won a phone! Pay $3 for delivery in the next ten minutes.” Lina never entered a contest, so the message is a scam.",
    tip: "If a message makes you feel rushed, stop and show it to somebody you trust.",
    questions: [
      { q: 'A message says it will double your $5 if you send it first. What should you do?', options: ['Send the money quickly.', 'Tell a parent and do not send it.', 'Send $1 to test it.'], right: 1, why: 'Nobody can promise to double your money.' },
      { q: 'A stranger asks you to approve a sign-in on your phone. What should you do?', options: ['Refuse, and tell a parent.', 'Approve it to be polite.', 'Send them a photo of the screen.'], right: 0, why: 'You should only approve a sign-in that you started yourself.' },
      { q: 'Which of these is a warning sign?', options: ['The person gives you time to think.', 'The person says you must act now.', 'The shop has a price list.'], right: 1, why: 'Scammers hurry you so that you do not stop to ask somebody.' },
    ] },
  { id: 'interest', title: 'How interest works', icon: 'star', color: 'var(--art-sun)',
    intro: ['Interest is a price for using money that belongs to somebody else.', 'You pay interest when you borrow. A bank may pay you interest when you save.'],
    example: "Sami borrows $20 and agrees to pay 5% interest. Five percent of $20 is $1, so Sami pays back $21.",
    tip: "Before you borrow, work out how much you will pay back in total.",
    questions: [
      { q: 'You borrow $10 and agree to pay 10% interest. How much do you pay back?', options: ['$10', '$11', '$20'], right: 1, why: 'Ten percent of $10 is $1, so you pay back $11.' },
      { q: 'Who receives the interest on a loan?', options: ['The person who borrowed', 'The person who lent the money', 'Nobody'], right: 1, why: 'The lender receives interest for letting somebody else use the money.' },
      { q: 'Which loan costs less, if everything else is the same?', options: ['The one with 5% interest', 'The one with 20% interest', 'They cost the same.'], right: 0, why: 'A lower rate means that you pay back less extra money.' },
    ] },
  { id: 'budget', title: 'Planning a budget', icon: 'calendar', color: 'var(--art-clay)',
    intro: ['A budget is a plan for your money before you spend it.', 'You list what comes in, and then you decide where each part should go.'],
    example: "Ife gets $10 a week. Ife plans $5 for lunch, $3 for a goal and $2 for fun. Every dollar has a job before the week begins.",
    tip: "Try writing next week’s plan now, and see how close you get.",
    questions: [
      { q: 'You get $10 a week. You plan $4 for lunch and $3 for savings. What is left?', options: ['$3', '$4', '$7'], right: 0, why: 'Four and three make seven, which leaves $3.' },
      { q: 'You spent more than you planned this week. What helps most?', options: ['Forget the plan.', 'Look at what changed and adjust the plan.', 'Hide the receipt.'], right: 1, why: 'A budget gets better each time you learn from it.' },
      { q: 'When is the best time to make a budget?', options: ['Before you spend', 'After the money is gone', 'Once a year'], right: 0, why: 'A plan can only guide your spending if it comes first.' },
    ] },
];
