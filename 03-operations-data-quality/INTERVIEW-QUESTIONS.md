# Interview questions: operations and data-quality case study

Ordered from introductory to technical. Practise them out loud with Claude in mentor mode: say "quiz me on the data project". It asks one at a time and grades your answer. The answers are deliberately not written here, so you don't memorize them.

## Introductory (recruiter or hiring manager)
1. Walk me through this project in two minutes.
2. Why did the clinic's reports disagree, in plain words?
3. What was the most important finding?
4. Is this real data? Were the patterns real?
5. How much of this did you build yourself, and how did you use AI?
6. What would you do differently with real data?

## Data quality
7. What are the data-quality dimensions you used? Give one example of each from this project.
8. How do you decide whether to fix, label, or delete a bad row?
9. Why didn't you delete rows with a blank booking date?
10. How did you tell the July reminder problem apart from a real drop in reminders?
11. Your checks found 12 of 12 planted problems. Why isn't that impressive on its own?
12. How would you stop these problems at the source instead of cleaning them every month?

## KPIs and analysis
13. Define the no-show rate you used. Why are cancellations and late cancels not in it?
14. What's the difference between fill rate and utilization?
15. Why did you only count bookings made 2+ days ahead when comparing reminders?
16. Online bookings had the highest no-show rate. Why didn't you conclude online booking is the problem?
17. One provider has the highest no-show rate. What would you say to the practice manager?
18. What is confounding? Where does it show up in this project?
19. This data is observational. How would you prove the reminder change works?

## Technical
20. Walk me through `sql/01_overall.sql`. What does the recursive CTE do?
21. How do you compute a median in SQLite?
22. Why compute the KPIs twice, in SQL and in pandas? What would a mismatch tell you?
23. How did you handle the UTC timestamps, including daylight saving time?
24. How do you find duplicates that have different IDs?
25. How would you do this cleanup in Excel Power Query?

## Recommendation and simulation
26. Explain the simulation in plain words. What are its assumptions?
27. Which assumption matters most, and how do you know?
28. Why is the simulation partly circular here, and why is it still useful?
29. How would you design the pilot, and what would you measure?

## Behavioral (use real work examples first, then this project)
30. Tell me about a time two reports disagreed and you had to find out why.
