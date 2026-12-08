# Interview questions: implementation case study

Ordered from introductory to technical. Practise them out loud with Claude in mentor mode: say "quiz me on the implementation project". It asks one at a time and grades your answer. The answers are deliberately not written here, so you don't memorize them.

## Introductory (recruiter or hiring manager)
1. Walk me through this project in two minutes.
2. What does an implementation specialist do, in your own words?
3. Was this a real clinic or a real go-live? Where did the data come from?
4. What was the most important thing you found?
5. Why is your recommendation "no-go" if all the checks pass?
6. How much of this did you build yourself, and how did you use AI?

## Implementation fundamentals
7. What questions do you ask first in discovery, and why those?
8. What's the difference between a business, a functional and a non-functional requirement? Give one of each from this project.
9. What is a data mapping spec? What goes in each column?
10. What is a mock migration, and why run more than one?
11. Who are the key stakeholders here, and how would you handle the front desk lead differently from the providers?
12. What is UAT, and how is it different from your SQL validation?
13. Walk me through the cutover timeline. What is the point of no return?
14. When would you roll back? Who decides?
15. What is hypercare, and how do you know when it is over?
16. How would you train front-desk staff who are nervous about a new system?

## Data and SQL
17. What does row-count reconciliation prove, and what does it not prove?
18. Why did the naive load pass the reconciliation check?
19. Explain one validation query line by line (pick V08 or V13).
20. What is an orphan record? How do you find one with SQL?
21. What is the difference between a LEFT JOIN and an INNER JOIN? Where does this project need a LEFT JOIN?
22. How did you decide when to merge duplicate patients automatically and when not to?
23. Why were two of the double-bookings invisible until the provider records were merged?
24. Why truncate long reasons instead of rejecting the appointment? What did you do to avoid losing information?
25. Your status-code check passed even with a wrong mapping. How would you protect against that in a real project?
26. How would this change for 500,000 patients instead of 500?
27. What would you do differently if the clinic changed time zones or the window crossed daylight saving?

## Behavioral (use real work examples first, then this project)
28. Tell me about a time a client wanted to go live before they were ready.
29. Tell me about a time you had to explain a technical problem to a non-technical person.
30. How do you keep a project moving when a decision is stuck with someone else?
