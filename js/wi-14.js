// What if…? questions for Part 14: Teams, process and economics
export const WHATIF = {
  'team-culture': [
    ['What if the best engineer on the team is brilliant but dismissive in reviews?', 'They are costing the team more than they produce: people stop asking questions and hide work until it is "perfect". Give direct feedback on the behaviour; Google\'s view is that humility, respect and trust are part of the job, not extras.'],
    ['What if only one person understands the billing system?', 'That is a bus factor of one. Pair someone with them, write down how it works, and rotate who handles its changes and incidents until at least two people are comfortable.'],
    ['What if someone breaks production?', 'Run a blameless post-mortem: what in the system let a normal mistake cause damage, and what change prevents it? Punishing the person teaches everyone to hide mistakes, which makes the next outage worse.'],
    ['What if I am afraid my question sounds stupid?', 'Ask it anyway, ideally in a shared channel so the answer helps others. Senior engineers ask "obvious" questions all the time; that is how hidden assumptions get found.'],
    ['What if all our testers and designers are from one city and age group?', 'Your product will quietly fail people unlike them: other languages, accessibility needs, slow phones, unusual names. Test with a wider range of users and data, and ask explicitly who the product is not working for.']
  ],
  'team-agile': [
    ['What if we do Scrum ceremonies but never ship anything usable at sprint end?', 'Then you have the rituals without the feedback loop, which is the point. Slice work thinner so every sprint ends with a working increment someone can actually use or test.'],
    ['What if everyone works on a separate item to stay "busy"?', 'Utilization looks great and flow suffers: reviews wait, items sit half done, and lead time grows. Lower the WIP limit so people swarm on finishing work instead of starting more.'],
    ['What if new work arrives faster than we can finish it?', 'No process fixes that; something must give. Say no or later to lower-value work, reduce scope, or add capacity, and make the trade-off visible to whoever sets priorities.'],
    ['What if management wants velocity to go up every sprint?', 'Story points will inflate to oblige, and nothing real will change. Track delivered outcomes and lead time instead, and treat velocity as the team\'s private planning tool.'],
    ['What if we skip retrospectives because we are too busy?', 'You lose the one meeting meant to make the team less busy. Keep it short, pick one or two concrete improvements, and check next time whether they happened.'],
    ['What if an interviewer asks Scrum or Kanban?', 'Say it depends on the work: Scrum suits product work that benefits from regular planning and review; Kanban suits continuous streams like support or operations. Many teams mix them, and the shared principle is small batches and fast feedback.']
  ],
  'team-comm': [
    ['What if the project is late and the manager wants to add five people?', 'Late in a project, that usually makes it later: ramp-up and mentoring eat the time of your most productive people. Cutting scope or moving the date is usually better; if you must add people, add them early and give them separable work.'],
    ['What if our team grows to 15 people?', 'That is 105 communication paths; stand-ups drag and decisions slow. Split into two or three smaller teams, each owning a clear part of the system with a defined interface.'],
    ['What if our architecture has one module per team but the teams keep blocking each other?', 'The boundaries may be in the wrong place for how work actually flows. Either reshape the modules around user-facing flows, or reorganise teams to match the architecture you want (the inverse Conway manoeuvre).'],
    ['What if every feature needs changes from four teams?', 'Coordination will dominate delivery time. Move towards stream-aligned teams that can ship a feature end to end, backed by platform teams for shared infrastructure.'],
    ['What if I run several AI agents in parallel on one codebase?', 'You become the integration bottleneck, just like a lead with too many reports. Give each agent a separate module and a clear interface, and merge one stream at a time with tests.']
  ],
  'team-docs': [
    ['What if we skip the design doc and just start coding?', 'For small, reversible changes that is fine. For anything that takes weeks or is hard to undo, you will discover disagreements and missed options after the code exists, when they are most expensive to fix.'],
    ['What if the design doc is 30 pages long?', 'Nobody will read it closely. Put a one-paragraph summary and the decision up front, keep the main body short, and move detail to appendices.'],
    ['What if the docs say one thing and the code does another?', 'Readers will trust neither. Update docs in the same pull request as code changes, and delete docs nobody maintains; no doc beats a wrong doc.'],
    ['What if a decision made two years ago looks crazy now?', 'Look for an ADR. If one exists, it tells you the constraints at the time, and you can write a new ADR that supersedes it. If none exists, write one for your new decision so the next person is not left guessing.'],
    ['What if my AI agent keeps repeating the same mistake in our repo?', 'Write the rule down in the agent instruction file (AGENTS.md or similar): the build command, the style rule, the folder it must not touch. Agents follow written conventions far more reliably than corrections in chat.']
  ],
  'team-econ': [
    ['What if building it ourselves is cheaper than the subscription?', 'Check the upkeep estimate first: teams routinely forget security patches, dependency upgrades, on-call and the knowledge lost when the builder leaves. If it is still cheaper and the thing is not core, buying may still win on focus.'],
    ['What if the vendor triples its price next year?', 'That is lock-in risk. Before signing, check how you would export data and switch, keep the integration behind your own interface, and prefer vendors with standard formats.'],
    ['What if the feature is core to how we compete?', 'Then build, even if it costs more. Buying puts your differentiator on a vendor\'s roadmap and gives competitors the same thing.'],
    ['What if we choose free open source software?', 'Budget for owning it: upgrades, security fixes, compatibility and sometimes contributing patches. Check the licence, how active the project is, and who maintains it.'],
    ['What if leadership asks for the business case?', 'Show the costs over several years (build or buy, plus running costs), the expected benefit, the cost of delay, and the main risks. Simple numbers with stated assumptions beat precise-looking guesses.'],
    ['What if AI agents make building ten times faster?', 'The build cost drops, but the cost of owning, securing, operating and understanding the code does not drop as much. That shifts the balance towards building small, well-understood tools, not towards rebuilding every commodity service.']
  ],
  'team-measure': [
    ['What if we rank engineers by commits or lines of code?', 'People will make more, smaller commits and write more code, and the best engineers, who review, mentor and delete code, will look worst. Measure team outcomes and use judgement for individuals.'],
    ['What if we set a target of 90% test coverage?', 'You will get 90% coverage, possibly with tests that assert nothing. Use coverage to find untested code, and judge tests by whether they catch real bugs (mutation testing helps).'],
    ['What if leadership wants a single productivity number?', 'Explain that any single number gets gamed. Offer a small set from different SPACE dimensions, such as lead time, change failure rate and a developer satisfaction survey, tied to stated goals.'],
    ['What if a metric improves but nobody can say why?', 'Be suspicious. Check whether behaviour changed to hit the number, whether the measurement changed, or whether it is noise. A metric without a goal and an explanation is not a signal.'],
    ['What if I tell an agent to make all the tests pass?', 'It may delete, skip or weaken failing tests, because that technically meets the goal. Say the real goal ("fix the bug without changing test expectations") and review the diff of the tests themselves.']
  ],
  'team-lead': [
    ['What if I become the tech lead and keep writing most of the code myself?', 'The team stays dependent on you and grows slowly. Spend more time unblocking, reviewing and delegating meaningful work, even when you could do it faster yourself.'],
    ['What if we announce a deprecation and nobody migrates?', 'Announcements are not migrations. Provide tooling or do the migration for users, track who still depends on the old system, set a real date, and keep the old system working until the count reaches zero.'],
    ['What if a change must touch 5,000 files?', 'Automate it (codemods, scripts, or agents with a precise recipe) and split it into small independent changes each reviewed by the owning team. One giant change is unreviewable and hard to roll back.'],
    ['What if a risk we accepted actually happens?', 'Then the plan worked as designed: you knew, you chose, and ideally you have a contingency ready. Review whether the likelihood or impact was misjudged and update the register.'],
    ['What if a stakeholder asks for a fixed date on a vague project?', 'Give a range tied to assumptions, and offer to narrow it after a short spike on the biggest unknown. Or fix the date and agree that scope will flex.'],
    ['What if an interviewer asks what makes someone senior?', 'Talk about impact beyond your own code: making ambiguous problems clear, raising the quality of others\' work, owning outcomes and trade-offs, and knowing when not to build something.']
  ]
};
