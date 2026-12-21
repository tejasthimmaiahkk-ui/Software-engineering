export const WHATIF = {
  'craft-time': [
    ['What if I write a "quick prototype" with no tests and it ends up in production for five years?', 'This is the most common way legacy code is born. When a prototype starts getting real users, treat that as a decision point: either rebuild it properly or add tests and structure before adding features, because every month you wait makes the retrofit more expensive.'],
    ['What if my project is solo and short, do I still need version control?', 'Yes, it is nearly free and saves you the first time you break something that worked an hour ago. What you can skip on a solo, short project is the heavier machinery: code review, design docs, a formal release process.'],
    ['What if nobody upgrades the dependencies for three years?', 'You will eventually be forced to (a security hole, an end-of-life runtime, a store requirement) and then you face many breaking changes at once with nobody who remembers the code. Small, regular upgrades are cheaper in total than one giant one.'],
    ['What if an AI agent can rewrite the code any time, does sustainability still matter?', 'More than ever. Rewriting is only safe if you can tell the new version behaves the same, which needs tests and clear requirements. Without them, a fast rewrite is just a fast way to introduce new bugs.'],
    ['What if the team grows from 3 to 30 in a year?', 'Everything that lived in people\'s heads has to move into writing and automation: conventions into formatters and linters, knowledge into docs, quality checks into CI. Things that worked by conversation stop working at that size.']
  ],
  'craft-hyrum': [
    ['What if I clearly document "the order of results is not guaranteed"?', 'It helps your argument when someone complains, but people will still depend on whatever order they observe. If you really want freedom to change it, randomise the order deliberately so nobody can come to rely on it.'],
    ['What if the change is a pure bug fix?', 'Someone may depend on the bug. Large platforms sometimes keep a bug behind a flag, or announce the fix and give users time, because a "fix" that breaks a big customer is still an outage for them.'],
    ['What if my API has only three internal users?', 'Hyrum\'s Law is mild at that size: you can talk to all three and change them together in one commit. The law bites when users are many, unknown or outside your control.'],
    ['What if I make my service much faster, could that break anyone?', 'Yes. Clients with race conditions or timing assumptions (a retry that expects a slow reply, a UI that expected a spinner) can start failing. Faster is usually good, but it is still a behaviour change.'],
    ['What if I ask an agent to keep "the same public API" during a refactor?', 'It will usually keep signatures, but may change ordering, defaults, error messages or exception types. Ask it to list observable behaviour changes explicitly and keep characterisation tests that pin the current outputs.']
  ],
  'craft-tradeoffs': [
    ['What if the commonly quoted "100x cost in production" number is not accurate?', 'It may not be, and researchers have questioned the old studies. The direction is still reliable: a fix found later touches more code, more people and possibly user data, so it costs more. Use the idea, not the exact figure.'],
    ['What if shifting left slows the team down?', 'Badly done, it can: a two-hour CI pipeline or a heavy review process kills momentum. The aim is fast, early checks (seconds to minutes) that catch most problems, keeping slow checks for the few things that need them.'],
    ['What if I can\'t get data to decide between two options?', 'Make the decision reversible if you can, pick the simpler option, write down why and what would make you change your mind, and set a date to look again. An undecided choice blocks everyone.'],
    ['What if a decision is very hard to reverse, like a database or a public API format?', 'Slow down for those: prototype, ask for review, write a short design doc. Spending a few days here is cheap compared with a migration later. Cheap, reversible choices deserve the opposite treatment: decide quickly.']
  ],
  'craft-process': [
    ['What if requirements really are fixed, like a regulatory report?', 'Then a plan-driven approach can work well, and some domains require documented phases and sign-offs. Even then, building and testing in increments inside the plan catches technical surprises earlier.'],
    ['What if a team says it is agile but ships once a year?', 'It has the ceremonies without the point. Agility is measured by how quickly working software reaches users and how cheaply the team can change direction, not by having stand-ups and sprints.'],
    ['What if we skip the retrospective because we are busy?', 'You lose the one meeting whose job is to make the others better. Teams that never reflect repeat the same problems; keep it short rather than dropping it.'],
    ['What if we use Kanban instead of Scrum?', 'Fine when work arrives unpredictably (support, operations) or the team dislikes fixed sprints. The key rule is the work-in-progress limit; without it Kanban becomes a long list of half-finished tasks.'],
    ['What if AI makes coding ten times faster, which process wins?', 'The bottleneck moves to deciding what to build and checking it is right. Short feedback loops win even harder, because building the wrong thing is now the main waste.']
  ],
  'craft-practice': [
    ['What if my manager asks me to ship a feature I believe is unsafe for users?', 'Raise it in writing with the specific risk and a safer alternative, and escalate if needed. Professional codes of ethics put the public interest first, and a clear written record protects both users and you.'],
    ['What if I copy a function from a GitHub repo that has no licence?', 'Without a licence, the author keeps all rights, so you have no permission to reuse it, even though it is public. Ask the author, find a licensed alternative, or write your own.'],
    ['What if my app collects location "just in case we need it later"?', 'That is the opposite of data minimisation, and many privacy laws require a clear purpose. Every extra piece of personal data is something to protect, disclose and possibly lose in a breach.'],
    ['What if accessibility is postponed to "version 2"?', 'Retrofitting is much harder than building it in: colours, layouts, custom controls and focus order all have to be reworked. It is also often a legal requirement, so treat it as part of done.'],
    ['What if I\'m a strong coder but a weak writer, does it matter at senior level?', 'A lot. Design docs, reviews and incident reports are how seniors influence decisions they don\'t implement themselves. Clear writing is a skill you can practise like any other.']
  ]
};
