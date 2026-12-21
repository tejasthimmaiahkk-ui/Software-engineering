export const WHATIF = {
  'req-kinds': [
    ['What if the customer insists on a specific solution, like "add an export button"?', 'Ask what they will do with the export. If the answer is "paste it into another tool", an integration may serve them better. Sometimes their solution is right, but you only know after you understand the problem behind it.'],
    ['What if users say one thing in interviews but do another?', 'That is normal: people describe what they think they do. Watching them work, looking at usage data and testing prototypes reveal actual behaviour, so combine methods instead of trusting interviews alone.'],
    ['What if nobody writes down the quality requirements?', 'They still exist, just unstated, and you discover them in production: the page is too slow, the service falls over at month end. Ask for numbers early ("how many users at peak? how fast is fast enough?").'],
    ['What if a constraint seems silly, like "must use our old database"?', 'Find out who set it and why. Some constraints are negotiable once someone hears the cost; others hide real reasons (a support contract, a compliance audit). Never quietly ignore one.'],
    ['What if I give an AI agent a feature request with no "why"?', 'It will build a plausible version of the literal request, which may miss the real need. Adding the user, the problem and the success measure usually changes the design for the better.']
  ],
  'req-stories': [
    ['What if a user story has no "so that" part?', 'You lose the reason, so you can\'t judge trade-offs or know when it is good enough. Ask the product owner for the outcome; often the story shrinks or changes once the goal is clear.'],
    ['What if our MVP is so minimal that users hate it?', 'An MVP should be minimal in scope but still viable for the thing it tests. If people reject it because it is broken or ugly, you learned nothing about your real assumption. Cut features, not quality.'],
    ['What if the backend team insists on finishing the whole database schema first?', 'That is horizontal layering, and the schema will be designed for guessed requirements. Build the schema for the first slice only and let it grow; migrations are cheaper than designing for features that change.'],
    ['What if an A/B test shows version B wins by 2% after one day?', 'Probably noise. Decide the sample size and metric before starting, run for at least a full weekly cycle, and beware of checking repeatedly and stopping at the first "win".'],
    ['What if acceptance criteria are vague, like "it should be user-friendly"?', 'They can\'t be tested, so nobody can say when the story is done. Rewrite as observable outcomes: "a first-time user can book an appointment in under two minutes without help".']
  ],
  'req-priority': [
    ['What if everything is labelled "Must have"?', 'Then nothing is prioritised. Ask, for each item: if this were missing on launch day, would we still launch? If yes, it isn\'t a must.'],
    ['What if the CEO\'s pet feature scores low on RICE?', 'Show the numbers and ask what you are missing: maybe there is strategic value the score doesn\'t capture. If it still goes ahead, record it as a deliberate bet, not a mistake in the model.'],
    ['What if we always build the highest RICE item and never fix tech debt?', 'Debt rarely scores well because its reach and impact are indirect, until it slows everything down. Many teams reserve a fixed share of capacity for maintenance instead of competing it against features.'],
    ['What if confidence is low on a high-impact idea?', 'Don\'t build it big; run a cheap experiment to raise confidence first (a prototype, a fake door test, a few interviews). Then re-score.'],
    ['What if a legal deadline is coming, but the feature has low reach?', 'Cost of delay dominates: missing it may mean fines or being shut out of a market. Frameworks like RICE ignore deadlines, so check urgency separately.']
  ],
  'req-estimate': [
    ['What if my manager wants one number, not a range?', 'Give the range and say what it depends on, then, if you must, a number with a stated confidence: "I\'m about 80% sure we\'ll be done by the 20th". A bare number will be heard as a promise.'],
    ['What if we estimate in story points instead of days?', 'Points measure relative size and let a team track its own pace without arguing about hours. They are only meaningful within one team; comparing points across teams or turning them into targets breaks them.'],
    ['What if the project is three months in and we still have the same uncertainty?', 'Then the cone has not narrowed because the risky decisions haven\'t been made. Find the biggest unknown (an integration, a performance question) and do a spike to resolve it.'],
    ['What if I pad every task by 50% to be safe?', 'The padding usually gets used anyway, and nobody can see where the real risk is. Estimate honestly and keep one visible buffer for the project.'],
    ['What if the optimistic and pessimistic estimates are very far apart?', 'That spread is information: the task is risky or poorly understood. Split it, investigate first, or schedule it early so you find out while there is still time to react.']
  ],
  'req-quality': [
    ['What if we promise 99.99% availability?', 'That is about four minutes of downtime a month, which usually needs redundancy everywhere, automated failover and a strong on-call setup. Each extra nine costs far more than the last; promise what users actually need.'],
    ['What if we add caching to fix a slow page?', 'It often works, but now you must decide how stale the data may be and how to invalidate it. Measure first: if the slowness is one bad query, fixing the query is simpler than a cache.'],
    ['What if a two-person startup adopts microservices from day one?', 'It pays the costs (network failures, deployment complexity, distributed debugging) without the benefit, which is letting many teams work independently. A well-structured single application is usually the better start.'],
    ['What if security and usability conflict, like forcing very frequent password changes?', 'Frequent forced changes push people to weak, predictable passwords; current guidance (such as NIST\'s) advises against them. Good security design looks for options that are both safer and easier, like passkeys or 2FA with remembered devices.'],
    ['What if requirements just say "the system must be fast"?', 'Turn it into a scenario: which operation, under what load, measured how. "Product search, 500 concurrent users, p95 under 300 ms" is something an architect, a test and an agent can all work with.'],
    ['What if we need ten times more users next year?', 'Ask which quality breaks first: often the database, a single queue or a costly third-party call. Write that as a scenario now, so today\'s design leaves room for it without building for it yet.']
  ]
};
