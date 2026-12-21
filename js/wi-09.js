export const WHATIF = {
  'qa-why': [
    ['What if all my tests pass: does that mean the code has no bugs?', 'No. It means none of the inputs you tried exposed a failure. Faults can sit in paths your tests never reach, which is why good testers pick inputs at boundaries and odd cases, not just the happy path.'],
    ['What if the same AI agent writes both the code and its tests?', 'Both can share the same misunderstanding of the requirement, so the tests confirm the bug. Write or at least review the expected values yourself from the spec, or have tests generated from the requirement separately from the code.'],
    ['What if nobody actually knows what the correct output is?', 'Then you have an oracle problem. Use partial oracles: properties that must always hold (output sorted, totals add up, round-trip gives the input back), comparison with an older trusted version, or a reference implementation.'],
    ['What if a platform team upgrades a library and breaks my feature?', 'Under the Beyoncé rule, if you had no test covering that behaviour, it is your problem. Large companies can only make big infrastructure changes safely because they trust tests to tell them what breaks.'],
    ['What if I skip tests to ship this week?', 'You often will ship faster this week, then pay it back with interest the first time you need to change that code. For throwaway prototypes that is a fine trade; for anything that will live, it rarely is.']
  ],
  'qa-pyramid': [
    ['What if we only write end-to-end tests, since they are the most realistic?', 'You get the ice-cream cone: a suite that takes an hour, fails randomly, and when it goes red tells you only that "checkout broke" somewhere. Keep a few E2E tests for critical journeys and push everything else down.'],
    ['What if my app is mostly glue code calling other services?', 'Then unit tests of glue prove little, and the testing trophy makes sense: invest most in integration tests against real or faked dependencies, plus static types and linting at the base.'],
    ['What if the test suite takes 40 minutes?', 'People stop running it locally and batch up changes, so failures are found late and are harder to pin to a cause. Parallelise, move slow tests down a layer, and run only tests affected by the change on each commit.'],
    ['What is the difference between a "small" test and a "unit" test?', 'Size is about resources (one process, no network, no sleeping) and decides speed and flakiness. Scope is about how much code is exercised. Google tracks both: a test can be small in size yet cover a fair chunk of code.'],
    ['What if an interviewer asks how I would test a new feature?', 'Talk in layers: unit tests for the logic and edge cases, integration tests for the database or API boundary, one end-to-end test for the main user journey, and how you would monitor it in production.']
  ],
  'qa-doubles': [
    ['What if I mock everything so tests run fast?', 'They will be fast and nearly useless: they verify that your code calls methods in the order you wrote, so they break on harmless refactors and stay green when the real dependency changes. Mock only the interactions that matter.'],
    ['What if the fake drifts away from the real service?', 'Then tests pass against behaviour production does not have. The fix is contract tests: run the same suite against both the fake and the real service regularly, ideally with the fake owned by the team that owns the service.'],
    ['What if my code creates its dependencies inside the function?', 'You cannot swap them out, so you cannot test it in isolation. Pass dependencies in through the constructor or parameters (dependency injection), and keep the creation in one place at the edge of the app.'],
    ['What if TDD feels slow?', 'It front-loads thinking about behaviour and interfaces, which pays off on logic-heavy code and bug fixes ("write the failing test that reproduces the bug first" is worth doing even if you never do full TDD). For exploratory UI work, test after.'],
    ['What if I want to know whether my tests are actually any good?', 'Try mutation testing: a tool makes small changes to your code (flip a > to >=, delete a line) and checks whether any test fails. Surviving mutants show exactly where your assertions are too weak.'],
    ['What if the code depends on the current time?', 'Inject a clock instead of reading the system time directly. Tests can then freeze time, jump to midnight or a leap day, and stop being flaky around date boundaries.']
  ],
  'qa-flaky': [
    ['What if we have 10,000 tests and each flakes once in 100,000 runs?', 'The chance of a fully clean run is about 0.99999 to the power of 10,000, roughly 90%, so one good change in ten fails CI for no reason. At that scale flakiness must be tracked and driven down, not shrugged off.'],
    ['What if we just auto-retry every failed test?', 'Merges unblock, but the flakiness is now invisible, and so are real intermittent bugs like race conditions. Retry if you must, but record every retry-pass and treat frequent ones as bugs with owners.'],
    ['What if a test fails only when run after another specific test?', 'That is an order dependency: the first test leaves shared state behind (a database row, a global variable, a file). Give each test its own fresh data, and run tests in random order to flush these out.'],
    ['What if management sets a 90% coverage target?', 'You will get 90% coverage, partly from tests that assert little. Use coverage to find untested areas and review what new code is covered, but judge quality by assertions, mutation results and escaped bugs.'],
    ['What if a test has a sleep(2) waiting for something to load?', 'On a slow CI machine 2 seconds is sometimes not enough (flaky), and on a fast one it wastes time on every run. Wait for the actual condition, with a generous timeout.']
  ],
  'qa-review': [
    ['What if my change is 3,000 lines?', 'Reviewers will skim it and approve, so it is effectively unreviewed. Split it: a refactor with no behaviour change, then the new feature, then the cleanup, each small enough to read properly.'],
    ['What if the linter produces hundreds of warnings nobody fixes?', 'Developers learn to ignore it, including the one warning that matters. Turn off noisy rules, fix or baseline the existing warnings, and make the remaining ones block merges.'],
    ['What if the AI-written code looks clean and the tests pass?', 'Fluent code lowers your guard. Check that every API it calls really exists, that errors are handled rather than swallowed, that it did not touch unrelated files or add dependencies, and that the tests would fail without the change.'],
    ['What if the reviewer and author disagree on style?', 'That is what a style guide and a formatter are for: settle it once, automate it, and stop spending review time on it. Review discussion should be about correctness and design.'],
    ['What if I am the only engineer on the project?', 'You can still get most of the value: let static analysis and tests do the mechanical checks, use an AI reviewer as a second pair of eyes, and reread your own diff the next morning before merging.']
  ],
  'qa-debt': [
    ['What if we never pay down technical debt?', 'Each feature costs a little more than the last, bugs rise, and eventually the team spends most of its time fighting the code. The usual end is a risky rewrite. Paying a steady slice (often quoted around 15 to 25% of capacity) avoids that.'],
    ['What if we stop all feature work for a three-month cleanup?', 'Big cleanup projects are hard to justify, easy to cancel halfway, and often go stale before finishing. Continuous, small refactoring alongside features, focused on code you are actively changing, usually works better.'],
    ['What if I refactor code that has no tests?', 'You cannot tell whether you changed behaviour. First add characterisation tests that pin down what the code does now, even if it looks wrong, then refactor in small steps under that safety net.'],
    ['What if a shortcut is genuinely needed to hit a launch?', 'Take it deliberately: write it down as a ticket with the cost and the plan to repay, and schedule the repayment. Prudent, recorded debt is a tool; hidden debt is a trap.'],
    ['What if an agent can rewrite the whole module in an hour?', 'Typing speed was never the bottleneck. A rewrite still loses the hidden knowledge baked into old code (edge cases, bug fixes). Have the agent refactor incrementally under existing tests rather than replace wholesale.']
  ]
};
