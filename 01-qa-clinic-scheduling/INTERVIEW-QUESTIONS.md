# Interview questions: QA case study

Ordered from introductory to technical. Practise them out loud with Claude in mentor mode: say "quiz me on the QA project". It asks one at a time and grades your answer. The answers are deliberately not written here, so you don't memorize them.

## Introductory (recruiter or hiring manager)
1. Walk me through this project in two minutes.
2. Why did you choose a healthcare scheduling scenario?
3. What was the most important thing you found?
4. Was this a real company? Were the bugs real?
5. How much of this did you build yourself, and how did you use AI?
6. What would you do differently next time?

## QA fundamentals
7. What's the difference between severity and priority? Give an example where they differ.
8. What is boundary-value analysis? Show me one boundary test in this project.
9. What's the difference between a positive and a negative test?
10. What is regression testing, and how does this project do it?
11. What's the difference between QA testing and UAT?
12. What makes a defect report good? What would a developer need from you?
13. What are entry and exit criteria? Why write them before testing?
14. What is exploratory testing, and when is it better than scripted testing?

## Technical
15. Why test at the API level instead of only through the UI?
16. Why query the database directly if the API already returned success?
17. Explain one SQL query from `tests/db/data-integrity.spec.ts`, line by line.
18. What is a page object, and why use one?
19. A test passes locally and fails in CI. How do you investigate?
20. How did you tell the WebKit bug apart from a flaky test?
21. Why does this suite run with one worker? How would you make it run in parallel safely?
22. What does an automated accessibility scan miss?
23. How would you test that the reminder text message is actually sent?
24. What is not tested here that you'd want before a real release?

## Behavioral (use real work examples first, then this project)
25. Tell me about a time you pushed back on a release.
26. Tell me about a time a developer disagreed with your defect report.
27. How do you test when the requirements are unclear?
28. How do you decide what to test first when time is short?
