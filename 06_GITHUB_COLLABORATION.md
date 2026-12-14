# GitHub collaboration workflow
Status: active baseline; repository created and verified private.

## Repository
Name: `the-council` | Visibility: Private | Default branch: `main`.
Canonical URL: https://github.com/BigD2920/the-council
Protect main, require pull request, passing CI and independent review. Disable direct pushes. Use signed releases where feasible.

## Branches
feature/<issue>-short-name
bugfix/<issue>-short-name
research/<issue>-short-name
benchmark/<issue>-short-name
security/<issue>-short-name

## Pull request must include
Linked issue; problem; solution; files changed; security/privacy impact; cost impact; tests actually run; screenshots/logs; docs/changelog; rollback plan; untested areas.

## AI contributor protocol
1. Read README and relevant docs.
2. Claim one issue.
3. State assumptions and intended file changes.
4. Work in a dedicated branch.
5. Avoid unrelated refactors.
6. Add/update tests.
7. Update docs.
8. Open PR with evidence.
9. Never merge own PR.
10. Never commit secrets, screen captures or private transcripts.
11. Do not change approval policy, data-sharing permissions or production settings without user approval.

## Board
Backlog → Ready → In Progress → Review → QA → Needs User Approval → Done.

## Milestones
M0 Foundation; M1 Companion; M2 Chat/providers; M3 Voice; M4 Screen sharing; M5 Specialist teams; M6 20-seat Council; M7 Optimizer; M8 Release hardening.

## Initial repository setup
The repository was verified as private and empty before this documentation baseline was published. Initial documentation commit is the first repository content. No application code or QA results are claimed.
