export const WHATIF = {
  'del-vcs': [
    ['What if my feature takes three weeks to build?', 'Keep merging into main anyway, in small pieces, with the unfinished parts hidden behind a feature flag or not yet wired into the UI. Three weeks of daily small merges is far less painful than one giant merge at the end.'],
    ['What if two people edit the same lines?', 'Version control cannot guess which edit is right, so it reports a merge conflict and a human decides. The longer both branches lived, the more such overlaps pile up and the less either person remembers why they made their change.'],
    ['What if we have 50 microservices: one repo or fifty?', 'One repo makes cross-service changes atomic and keeps dependency versions consistent, but needs build tooling that only builds what changed. Fifty repos give teams independence but let versions drift. Many companies pick a monorepo once cross-cutting changes become common.'],
    ['What if a commit message just says "fix"?', 'Six months later, someone running blame on a strange line learns nothing. A good message says why the change was made, because the diff already says what changed.'],
    ['What if an agent works on a long-lived branch for a week?', 'Main moves on underneath it, so you get a large, conflict-heavy merge and a diff too big to review well. Give agents small tasks that merge within a day.']
  ],
  'del-ci': [
    ['What if main is red and everyone keeps pushing?', 'New breakages hide behind the first one, nobody can tell which change caused what, and the fix gets harder by the hour. Teams that practise CI treat a red main as "stop and fix or revert now".'],
    ['What if the build works on my machine but not in CI?', 'The build is not hermetic: it depends on something installed locally (a tool version, an environment variable, a file). Declare every input explicitly, pin versions, and build in a clean container.'],
    ['What if a library bumps its minor version and breaks us?', 'Semantic versioning is a promise, not a guarantee. This is why lockfiles exist: you upgrade deliberately, on a branch, with the full test suite, rather than discovering it in production.'],
    ['What if two of our libraries need different major versions of the same dependency?', 'That is the diamond dependency problem. Options: upgrade one side, find versions that overlap, or in some ecosystems load both versions side by side. Google avoids it with the one-version rule in its monorepo.'],
    ['What if CI takes an hour?', 'Developers context-switch while waiting and batch changes, which makes failures bigger and slower to diagnose. Split fast checks to run first, parallelise, cache build outputs and run only the tests affected by the change.'],
    ['What if an agent adds a dependency for a five-line helper?', 'Every dependency is code you now trust, update and patch for security, plus everything it depends on. For trivial helpers, write the five lines; save dependencies for real value.']
  ],
  'del-deploy': [
    ['What if we deploy on Friday afternoon?', 'The fear behind "no Friday deploys" is really a fear of slow detection and slow rollback. With canaries, good monitoring and one-click rollback a Friday deploy is low risk; without them every deploy is risky, Friday just has fewer people around.'],
    ['What if the new version needs a new database column?', 'Use expand and contract: add the column (nullable or with a default) first, deploy code that writes both old and new, backfill, switch reads, and only later drop the old column. Every step stays compatible with the previous app version.'],
    ['What if the canary looks fine but the bug only hits 0.1% of users?', 'A small canary may see too few such users to notice. Watch the canary long enough, compare it carefully with the baseline, and keep watching after full rollout; some bugs only show at full traffic.'],
    ['What if rollback is impossible because the migration deleted data?', 'Then you are forced to roll forward under pressure, the worst time to write code. That is why destructive changes go out separately, after the code no longer needs the old data, and after backups are checked.'],
    ['What if we use blue-green for a service with 1,000 servers?', 'You need capacity for 2,000 during the switch, which can be expensive. Many large services use rolling or canary deployments instead and keep blue-green for smaller, critical services.']
  ],
  'del-flags': [
    ['What if a flag check is slow or the flag service goes down?', 'Flags should be evaluated from a local, cached copy, with a safe default compiled in. If the flag service is unreachable, the app must keep working with the last known or default values.'],
    ['What if we have 400 flags and nobody knows which are still used?', 'That is flag debt: dead code paths, confusing behaviour, and combinations nobody has tested. Give each release flag an owner and an expiry, and remove the flag and the losing code path once a rollout is complete.'],
    ['What if raising a rollout from 10% to 20% switches some users from new back to old?', 'Then bucketing is broken. Users should be hashed into a stable bucket so a growing percentage only ever adds people; flipping users back and forth is confusing and corrupts experiment results.'],
    ['What if I use flags to keep a feature off in production while I finish it?', 'That is exactly the point of release flags: it lets you merge into main daily without users seeing half-built work. Just make sure the flag defaults to off and the flagged code cannot run partially.'],
    ['What if a config change takes down production?', 'It happens often: bad config pushes cause a large share of real outages. Treat config like code: review it, validate it automatically, and roll it out progressively with a fast way to revert.']
  ],
  'del-infra': [
    ['What if someone fixes production by SSHing in and editing a file?', 'The fix is undocumented, and the next deploy or reconciliation quietly reverts it. Make the change in the infrastructure code, review it, and let the tooling apply it, so it is reproducible and recorded.'],
    ['What if a container keeps crashing right after it starts?', 'The orchestrator will keep restarting it, backing off between tries (Kubernetes calls this CrashLoopBackOff). Reconciliation cannot fix a broken image; check the logs, roll back the image, or fix the config it needs.'],
    ['What if the app stores user sessions in memory?', 'Then the process is not stateless: kill it or add a second copy and users get logged out or see inconsistent data. Keep state in a shared store (database, cache) so any copy can serve any request.'],
    ['What if staging uses a tiny database and production a huge one?', 'Queries that are instant in staging can take minutes in production, and migrations that finish in seconds can lock tables for an hour. Keep environments as similar as practical, and test heavy operations on production-sized data.'],
    ['What if we put database passwords in the code repository?', 'Anyone with repo access, and everyone who ever cloned it, has them forever. Keep secrets in the environment or a secrets manager, injected at runtime, as the twelve-factor app suggests for all config.'],
    ['When is serverless a bad fit?', 'Long-running jobs, steady high traffic (often cheaper on reserved machines), very latency-sensitive paths that suffer from cold starts, and workloads needing special hardware or fine control of the runtime.']
  ],
  'del-dora': [
    ['What if we deploy 50 times a day but a third of deploys break something?', 'High speed with poor stability is not elite performance; it usually means checks are missing. Invest in tests, canaries and fast rollback until change failure rate falls, without slowing deploys back down.'],
    ['What if we deploy every quarter to be safe?', 'Big releases bundle hundreds of changes, so each one is riskier, harder to test, and much harder to debug when it fails. DORA data consistently shows smaller, more frequent changes improve stability too.'],
    ['What if managers rank teams by deployment frequency?', 'Goodhart\'s law kicks in: teams split deploys into meaningless pieces and the number stops meaning anything. Use the metrics for teams to find their own bottlenecks, not for comparing or rewarding people.'],
    ['What if we cannot measure lead time precisely?', 'Rough is fine. Sample a few recent changes and note commit time and production time from your version control and deploy logs. The point is to spot the big waits, like a review queue or a weekly release window.'],
    ['What if we never have failures, so time to restore is unknown?', 'Either you are very good, deploy rarely, or failures go unnoticed. Check your monitoring, and practise recovery with game days so the first real incident is not the first time anyone rolls back.']
  ]
};
