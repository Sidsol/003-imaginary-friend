# Imaginary friend

I want to build an application to help kids to learn, in a fun an interactive way using LLMs to animate an imaginary friend.

The project will focus on three user endpoints.

## The imaginary friend
> Children aged 5-10 learn most effectively through conversational, playful, emotionally-engaging interaction. Existing educational apps are largely tap-driven, isolating, and disconnected from how young children naturally explore the world (talking, asking "why", telling stories, pretend play). Parents want their children to benefit from modern conversational AI, but off-the-shelf AI tools are unsafe for young children: they lack age-appropriate content guardrails, voice-first UX, verifiable parental consent, durable child-safe memory, and offline resilience.The Imaginary Friend child app addresses this by giving a child a persistent, customizable, voice-first AI companion that plays, reads stories, and helps with early reading and math — learning the child's interests and skill level over time — within a privacy-preserving, kid-safe envelope that defers all PII, billing, and supervision concerns to a future Parent app.

### Features
1. Persistent, customizable SVG based AI companion avatar created by the child - MVP
2. Voice-first interaction as the primary UX (speak, listen, converse) - MVP
3. Conversational, playful tone tuned for ages 5–10 - MVP
4. Emotionally engaging responses (curiosity, encouragement, humor, empathy) - MVP
5. Pretend-play and storytelling modes (co-create stories, role-play scenarios) - MVP
6. Guided reading sessions with adaptive difficulty based on the child's reading level - MVP
7. Interactive math practice scaled to the child's current skill - MVP
8. Open-ended "why" Q&A with age-appropriate, factual answers - MVP
9. Camera-assisted exploration (child shows objects; companion identifies and discusses them) - MVP
10. Durable child-safe memory (remembers name, birthday, favorite color, toy, interests) - MVP
11. Adaptive personality that evolves with the child's age, preferences, and learning style- Post MVP
12. Activity modes with dedicated interfaces (Story Time, Math Time, Learning Time, Play Time) - MVP
13. On-device LLM for low-latency responses and offline resilience - Post MVP
14. Cloud LLM primary (ChatGPT, Claude, Gemini) - MVP
15. Seamless offline-to-online handoff with no data loss - Post MVP
16. Age-appropriate content guardrails and topic filtering - Post MVP
17. No direct collection of PII from the child - MVP
18. all identity and consent deferred to the Parent app - Post MVP
19. Cross-platform support (iOS phone/tablet, Android phone/tablet, web browser) - MVP
20. Animated, on-screen companion that moves around and reacts playfully - MVP
21. Session activity logging (activities completed, duration, skill signals) surfaced to Parent and Teacher dashboards - Post MVP
22. LLM should have a mechanism to trigger animation based on the childs interaction. - MVP


### Platforms
iOS - phone/tablets - MVP
Android - phone/tablets - MVP
Web browser - Comes later

## The parent dashboard
> Parents ultimate dashboard; This should help the parent understand the interaction the child has with the Imaginary friend. It should also help the parent steer the imaginary friend to focus on certain topics that the parents would like help with improving. The parent should create the childs account through this application, allowing us to ensure underage children are approved by a parent to use. 

1. parents should get a break down of how the child interacted with their imaginary friend. This should include a break down of activities completed and an analysis of the childs current, reading/math/any subject levels and provide parent with resources to help the child learn outside the app.
2. The parent(s) should be able to set parental controls 
* Off topic topics
* What tools can the imaginary friend use
* Focus topics
3. Information Dashboards
4. Onboarding for underage children

### Platforms
iOS - phone/tablets - comes later
Android - phone/tablets - Comes later
Web browser - Comes later

## Teacher Dashboards
> Teachers ultimate dashboard; This should be similar to the parents dashboard but instead of just a few children in the family it should be for all children the teacher is in charge of teaching. The dashboards should be split by classrooms. We need a mechanism to link a child to the correct teacher when the student enters the correct grade to be with a specific teacher/school and then automatically loose access when the course ends. The teacher should have the ability to assign homework to the student through their dashboard. The teacher should get a breakdown of the sturdent interaction with the homework assignment that will help them better teach the student in the classroom. 

## Features
1. Classroom-based teacher dashboard
2. Unified view of all assigned students across one or more classrooms
3. Classroom filters and drill-down by class, grade, and subject
4. Automatic student-to-teacher assignment based on school, grade, and roster rules
5. Enrollment lifecycle access control (grant access at course start, revoke access at course end)
6. Manual override tools for admins/teachers to adjust student-teacher assignments
7. Homework creation and assignment workflow for individual students, groups, or entire classrooms
8. Homework scheduling with due dates, recurrence, and assignment status tracking
9. Student homework engagement analytics (time spent, completion rate, attempts, accuracy)
10. Learning progress insights tied to assignments (skill strengths, gaps, and trends)
11. Per-student and per-class performance summaries to support lesson planning
12. Alerts for at-risk students (missing work, low engagement, repeated struggle areas)
13. Teacher feedback tools (comments, hints, follow-up tasks, reassignments)
14. Exportable reports for parent communication and school administration
15. Privacy and permissions model aligned with teacher, school, and district roles

### Platforms
Web browser - Comes later