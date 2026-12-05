// Week 7 — Foundations & Advanced Interviewing Techniques (source: "week 7.pdf", 14 slides)
const seedModule = {
  week: 7,
  slug: "week-07-foundations-and-advanced-interviewing",
  title: "Week 7: Foundations and Advanced Interviewing Techniques",
  subtitle: "Professional employment interview skills for the Filipino workplace",
  examPeriod: "finals",
  difficulty: "intermediate",
  authors: ["Dr. Romel De Guia"],
  tags: ["employment interview", "structured interview", "behavioral interview", "STAR method", "interviewer bias", "reliability and validity", "remote interviewing", "selection methods"],
  footer: "Employment Interview Finals (two-part series) | October 2026\nContact: romel_deguia@sdca.edu.ph",
  pdf: "week 7.pdf",
  images: {
    cover: { page: 1 },
    types: { page: 3, rect: [832, 165, 532, 517] },
    quality: { page: 4, rect: [870, 142, 495, 540] },
    conversation: { page: 5, rect: [813, 146, 551, 536] },
    listening: { page: 6, rect: [847, 153, 517, 525] },
    ethics: { page: 7, rect: [847, 142, 517, 540] },
    star: { page: 9, rect: [836, 153, 528, 525] },
    lens: { page: 10, rect: [877, 153, 487, 525] },
    panel: { page: 11, rect: [825, 142, 540, 540] },
    scoring: { page: 12, rect: [843, 142, 521, 540] },
    remote: { page: 13, rect: [809, 142, 554, 540] },
  },
  sections: [
    {
      title: "Part 1 Foundations: The Interview as a Fair, Useful Hiring Tool",
      body: `
This two-part series builds professional employment interview skills for the Filipino workplace.

*Part 1 (Foundations) covers:* purpose • types • reliability • validity • preparation • communication • bias • legality.

*Part 2 (Advanced) covers:* behavioral • STAR • competency • situational • technical • panel • scoring • remote.
`,
    },
    {
      title: "Purpose and Types of Interviews",
      body: `
Interviews gather job-relevant evidence, assess fit, and support defensible hiring decisions.

![Split scene of a formal structured interview and a casual unstructured conversation](types "Structured vs. unstructured interviews.")

## Structured format

A **structured interview** uses the same questions and a scoring guide for every candidate.

- *Plus:* fairer, more reliable.
- *Minus:* less conversational.

## Unstructured format

An **unstructured interview** is a flexible conversation.

- *Plus:* rich, adaptive detail.
- *Minus:* higher bias risk.

*Philippine context:* BPOs often standardize their interviews; small local firms may rely on informal conversation.
`,
    },
    {
      title: "Quality: Reliable, Valid, Ready",
      body: `
1. **Reliability:** results stay consistent across time and interviewers.
2. **Validity:** evidence accurately predicts future job performance.
3. *Prepare:* analyze the job • brief the panel • set the room • write questions from **competency profiles**.

![An interview panel preparing materials around a table](quality "Preparation makes interviews reliable and valid.")

*Example: school administrative staff.* Before interviewing for a school registrar's assistant, the panel lists the job's competencies (records accuracy, customer service, confidentiality), writes one question per competency, agrees on what a good answer sounds like, and prepares a quiet room.
`,
    },
    {
      title: "Guide the Conversation, Then Go Deeper",
      body: `
- *Sequence:* open → experience → evidence → close. Logical order creates flow.
- **Rapport:** greet warmly, use brief small talk, and show cultural sensitivity.
- **Probing questions** dig deeper into an answer: "What happened next?" "What was your role?" "What did you learn?"

![An interviewer building rapport with an applicant](conversation "Rapport first, then probe for evidence.")
`,
    },
    {
      title: "Interviewer Discipline: Listen for Evidence, Not Impressions",
      body: `
- **Active listening:** notice nonverbal cues. Summarize answers to confirm meaning.
- *Note-taking:* capture evidence without losing eye contact or rapport.
- *Bias check:* pause before scoring and watch for these biases:
  - The **halo effect**: one positive trait colors the whole evaluation.
  - **Confirmation bias**: seeking evidence that supports a first impression.
  - **Cultural bias**: judging candidates by the interviewer's own cultural norms.

![An interview panel listening carefully, with a balance-scale icon for fairness](listening "Pause before scoring: check for bias.")

*Example of the halo effect:* A candidate graduated from a prestigious university, so the interviewer rates their teamwork highly even though their teamwork answer was vague.
`,
    },
    {
      title: "Ethics and Law: Ask About the Job, Not Private Life",
      body: `
## Avoid asking about

- Age
- Marital status
- Pregnancy plans
- Religion
- Disability unrelated to essential duties

## Ask instead

- "Can you meet the role's schedule?"
- "Can you perform these essential functions?"

![An interviewer asking job-related questions in a formal setting](ethics "Keep questions job-related and consistent.")

*Philippine practice:* keep questions job-related, non-discriminatory, necessary, and consistent for every candidate.
`,
    },
    {
      title: "Part 2 Advanced: Turn Answers into Evidence",
      body: `
Part 2 turns answers into evidence: behavioral • STAR • competency • situational • technical • panel • scoring • remote.
`,
    },
    {
      title: "Behavioral Evidence: Past Behavior, Made Specific",
      body: `
**Behavioral event interviews** use real past actions, not hypotheticals, to predict future performance. Answers are organized with the **STAR method**:

- *S, Situation:* set the context.
- *T, Task:* define responsibility.
- *A, Action:* explain what you did.
- *R, Result:* show the outcome.

![An applicant describing a past experience while the interviewer listens](star "STAR: situation, task, action, result.")

*Retail example:* "Tell us about a time you recovered an unhappy customer."

A strong STAR answer: "A customer was angry that her order was wrong (situation). As shift lead, I had to fix it (task). I apologized, replaced the item at once, and gave her a discount voucher (action). She thanked us and came back the next week (result)."
`,
    },
    {
      title: "Choose the Lens: Three Ways to Test Readiness",
      body: `
- A **competency-based interview** assesses required skills and attributes through evidence.
- A **situational interview** uses a hypothetical challenge to explore judgment.
- A **technical interview** tests specific job knowledge or skill, such as diagnosing an IT support issue.

![An applicant working through a technical problem on a computer](lens "Competency-based, situational, and technical interviews.")

*Situational example:* "What would you do if two customers needed help at the same time and you were alone at the counter?"
`,
    },
    {
      title: "Deeper Evidence: Coordinate the Panel, Probe the Moment",
      body: `
- **Panel interview:** assign roles, agree on criteria, and avoid duplicate questions.
- *Probe:* clarify ownership, choices, obstacles, and measurable outcomes.
- **Critical incident technique:** explore one challenging past event: what happened, what changed, what was learned?

![A panel of interviewers facing an applicant in a formal room](panel "A coordinated panel interview.")
`,
    },
    {
      title: "Fair Judgment: Standardize Scores, Humanize the Moment",
      body: `
**Scoring anchors** define what weak, acceptable, and strong evidence looks like before interviewing.

## When applicants struggle

- *Nervous:* pause and reassure.
- *Evasive:* ask for specifics.
- *Aggressive:* set calm boundaries.

![An interviewer calmly reassuring a nervous applicant](scoring "Professionalism protects the candidate and the decision.")

Professionalism protects both the candidate experience and decision quality.
`,
    },
    {
      title: "Remote: Be Present, Even Through a Screen",
      body: `
- *Before:* test audio, camera, platform, lighting, and backup contact.
- *During:* look at the camera, explain pauses, and build rapport deliberately.
- *Trade-off:* wider access and speed, balanced against technical issues and fewer nonverbal cues.

![Two people in a video-call interview](remote "Remote interviews need deliberate rapport.")

## Discussion

Thank you for your attention! Questions, reflections, or interview scenarios to discuss?
`,
    },
  ],
  glossary: [
    { term: "structured interview", section: 2, definition: "An interview that uses the same questions and a scoring guide for every candidate: fairer and more reliable, but less conversational." },
    { term: "unstructured interview", section: 2, definition: "A flexible conversational interview: rich, adaptive detail, but higher bias risk." },
    { term: "Reliability", section: 3, definition: "Consistency of interview results across time and interviewers." },
    { term: "Validity", section: 3, definition: "The degree to which interview evidence accurately predicts future job performance." },
    { term: "Rapport", section: 4, definition: "A comfortable, trusting connection built by greeting warmly, brief small talk, and cultural sensitivity." },
    { term: "Probing questions", section: 4, definition: "Follow-up questions that dig deeper, such as \"What happened next?\" or \"What was your role?\"" },
    { term: "Active listening", section: 5, definition: "Attending to answers and nonverbal cues, and summarizing to confirm meaning." },
    { term: "halo effect", section: 5, definition: "Bias in which one positive trait colors the whole evaluation of a candidate." },
    { term: "Confirmation bias", section: 5, definition: "Bias in which the interviewer seeks evidence that supports a first impression." },
    { term: "Cultural bias", section: 5, definition: "Judging candidates by the interviewer's own cultural norms." },
    { term: "Behavioral event interviews", section: 8, definition: "Interviews that use real past actions, not hypotheticals, to predict future performance." },
    { term: "STAR method", section: 8, definition: "A structure for behavioral answers: Situation, Task, Action, Result." },
    { term: "situational interview", section: 9, definition: "An interview that uses a hypothetical challenge to explore judgment." },
    { term: "technical interview", section: 9, definition: "An interview that tests specific job knowledge or skill." },
    { term: "Critical incident technique", section: 10, definition: "Exploring one challenging past event: what happened, what changed, and what was learned." },
    { term: "Scoring anchors", section: 11, definition: "Descriptions, set before interviewing, of what weak, acceptable, and strong evidence looks like." },
  ],
  questions: [
    { type: "multiple_choice", section: 2, prompt: "Which interview type uses the same questions and scoring guide for everyone?", choices: ["Structured", "Unstructured", "Stress", "Group"], correct: 0, explanation: "Structured interviews use the same questions and scoring guide." },
    { type: "multiple_choice", section: 2, prompt: "What is the main drawback of an unstructured interview?", choices: ["Less detail", "Higher bias risk", "Too many questions", "It cannot be done online"], correct: 1, explanation: "Unstructured: rich, adaptive detail, but higher bias risk." },
    { type: "true_false", section: 2, prompt: "In the Philippine context, BPOs often standardize their interviews.", answer: true, explanation: "BPOs often standardize; small local firms may rely on informal conversation." },
    { type: "multiple_choice", section: 3, prompt: "Results that stay consistent across time and interviewers show:", choices: ["Validity", "Reliability", "Rapport", "Halo effect"], correct: 1, explanation: "Reliability is consistency across time and interviewers." },
    { type: "identification", section: 3, prompt: "What quality means interview evidence accurately predicts future job performance?", answer: "Validity", explanation: "Validity: evidence accurately predicts job performance." },
    { type: "multiple_choice", section: 3, prompt: "Interview questions should be written from:", choices: ["The interviewer's personal preferences", "Competency profiles", "The applicant's social media", "Last year's questions only"], correct: 1, explanation: "Write questions from competency profiles." },
    { type: "multiple_choice", section: 4, prompt: "What is the recommended interview sequence?", choices: ["Close → evidence → open → experience", "Open → experience → evidence → close", "Evidence → open → close → experience", "Experience → close → open → evidence"], correct: 1, explanation: "Open → experience → evidence → close." },
    { type: "true_false", section: 4, prompt: "\"What did you learn?\" is an example of a probing question.", answer: true, explanation: "Probes include \"What happened next?\", \"What was your role?\", and \"What did you learn?\"" },
    { type: "multiple_choice", section: 5, prompt: "An interviewer rates every skill highly because the candidate is very well-dressed. This is the:", choices: ["Halo effect", "Confirmation bias", "Cultural bias", "Reliability"], correct: 0, explanation: "The halo effect lets one positive trait color the whole evaluation." },
    { type: "identification", section: 5, prompt: "What bias involves seeking evidence that supports a first impression?", answer: "Confirmation bias", explanation: "Confirmation bias seeks evidence that confirms a first impression." },
    { type: "multiple_choice", section: 6, prompt: "Which question is acceptable in an employment interview?", choices: ["Are you planning to get pregnant?", "What is your religion?", "Can you meet the role's schedule?", "Are you married?"], correct: 2, explanation: "Ask about the job, not private life." },
    { type: "true_false", section: 6, prompt: "Interview questions should be consistent for every candidate.", answer: true, explanation: "Keep questions job-related, non-discriminatory, necessary, and consistent." },
    { type: "identification", section: 8, prompt: "What does the A in STAR stand for?", answer: "Action", explanation: "STAR: Situation, Task, Action, Result." },
    { type: "multiple_choice", section: 8, prompt: "Behavioral event interviews predict future performance using:", choices: ["Hypothetical situations", "Real past actions", "Personality tests", "References only"], correct: 1, explanation: "They use real past actions, not hypotheticals." },
    { type: "multiple_choice", section: 8, prompt: "In STAR, \"define responsibility\" is the:", choices: ["Situation", "Task", "Action", "Result"], correct: 1, explanation: "Task: define responsibility." },
    { type: "multiple_choice", section: 9, prompt: "\"What would you do if two customers needed help at once?\" is an example of which interview?", choices: ["Behavioral", "Situational", "Technical", "Unstructured"], correct: 1, explanation: "A hypothetical challenge exploring judgment is a situational interview." },
    { type: "multiple_choice", section: 9, prompt: "Diagnosing an IT support issue during an interview is part of a:", choices: ["Technical interview", "Situational interview", "Panel interview", "Exit interview"], correct: 0, explanation: "A technical interview tests specific job knowledge or skill." },
    { type: "true_false", section: 10, prompt: "In a panel interview, members should ask duplicate questions to double-check answers.", answer: false, explanation: "Assign roles, agree on criteria, and avoid duplicate questions." },
    { type: "identification", section: 10, prompt: "What technique explores one challenging past event: what happened, what changed, and what was learned?", answer: "Critical incident technique", accepted: ["Critical incident", "Critical incident interview"], explanation: "That is the critical incident technique." },
    { type: "multiple_choice", section: 11, prompt: "How should an interviewer respond to an evasive applicant?", choices: ["Pause and reassure", "Ask for specifics", "Set calm boundaries", "End the interview"], correct: 1, explanation: "Nervous → pause and reassure; evasive → ask for specifics; aggressive → set calm boundaries." },
    { type: "true_false", section: 11, prompt: "Scoring anchors should be defined after all interviews are finished.", answer: false, explanation: "Define scoring anchors before interviewing." },
    { type: "multiple_choice", section: 12, prompt: "What is a trade-off of remote interviews?", choices: ["Narrower access", "Fewer nonverbal cues and possible technical issues", "Slower hiring", "Higher travel costs"], correct: 1, explanation: "Wider access and speed, balanced against technical issues and fewer nonverbal cues." },
  ],
  flashcards: [
    { front: "Structured vs. unstructured interview", back: "Structured: same questions + scoring guide; fairer, more reliable, less conversational. Unstructured: flexible; rich detail, higher bias risk." },
    { front: "Interview preparation steps", back: "Analyze the job, brief the panel, set the room, write questions from competency profiles." },
    { front: "Interview sequence", back: "Open → experience → evidence → close." },
    { front: "Three interviewer biases to check", back: "Halo effect, confirmation bias, cultural bias." },
    { front: "Topics to avoid in interviews", back: "Age, marital status, pregnancy plans, religion, disability unrelated to essential duties." },
    { front: "STAR method", back: "Situation (context), Task (responsibility), Action (what you did), Result (outcome)." },
    { front: "Three interview lenses", back: "Competency-based (skills via evidence), situational (hypothetical judgment), technical (job knowledge or skill)." },
    { front: "Handling struggling applicants", back: "Nervous → pause and reassure. Evasive → ask for specifics. Aggressive → set calm boundaries." },
    { front: "Remote interview: before and during", back: "Before: test audio, camera, platform, lighting, backup contact. During: look at the camera, explain pauses, build rapport deliberately." },
  ],
};

export default seedModule;
