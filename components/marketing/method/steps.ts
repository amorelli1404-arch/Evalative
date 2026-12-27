// components/marketing/method/steps.ts
//
// How an answer is made, in three steps. The homepage shows them in one row
// (independence/Steps.tsx); on /about each has the sample home's numbers beside
// it (MethodScene.tsx). Said once, here.

export const STEPS: readonly { title: string; body: string }[] = [
  {
    title: "Tell us about the home.",
    body: "The price, the loan, the rent and how long you plan to stay. Or start with our sample home.",
  },
  {
    title: "We do the math.",
    body: "We add up the costs of each choice. You can see every step and check it yourself.",
  },
  {
    title: "You get a clear answer.",
    body: "Which choice leaves you better off, by how much, and what to do next. In the dashboard you can change any number and see the new answer.",
  },
];
