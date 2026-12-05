// Week 9 — Integrated Applicant Profiling, Selection & Employee Development (source: "Week 9.pdf", 14 slides; deck is titled "Week 12 & 13")
const seedModule = {
  week: 9,
  slug: "week-09-integrated-profiling-selection-development",
  title: "Week 9: Integrated Applicant Profiling, Selection and Employee Development",
  subtitle: "From evidence-based hiring decisions to purposeful employee growth",
  examPeriod: "finals",
  difficulty: "advanced",
  authors: ["Dr. Romel De Guia"],
  tags: ["selection decision-making", "applicant profiling", "multiple-hurdle model", "compensatory model", "training needs analysis", "onboarding", "employee development", "succession planning"],
  footer: "Human Resource Management | Integrated Applicant Profiling, Selection and Employee Development (lecture deck: Week 12 & 13)",
  pdf: "Week 9.pdf",
  images: {
    cover: { page: 1 },
    streams: { page: 3 },
    models: { page: 4 },
    cutscores: { page: 5 },
    recommend: { page: 6, rect: [840, 142, 525, 570] },
    journey: { page: 8 },
    tna: { page: 9 },
    onboarding: { page: 10, rect: [74, 165, 788, 525] },
    culture: { page: 11, rect: [697, 157, 667, 562] },
    pipeline: { page: 12 },
    system: { page: 13 },
  },
  sections: [
    {
      title: "Part 1: One Candidate, Five Evidence Streams",
      body: `
*Part 1: Integrated applicant profiling and selection decision-making.*

An **integrated profile** combines five evidence streams about one candidate:

- Interview
- Résumé
- Test
- Work sample
- References

![Five evidence streams flowing into an integrated profile](streams "Interview, résumé, test, work sample, and references feed one integrated profile.")

1. A holistic view improves prediction accuracy.
2. Each source fills a different evidence gap.
3. No single measure should dominate the decision.
`,
    },
    {
      title: "Choose the Model Before Seeing the Scores",
      body: `
## Sequential cutoffs

The **multiple-hurdle model** uses sequential cutoffs. Candidates must pass each stage before advancing. It is efficient when early screens are valid and inexpensive.

## Offsetting strengths

In the **compensatory model**, strength in one area can offset weakness in another. It is best when overall potential matters more than a single threshold.

![Slide comparing the multiple-hurdle and compensatory models, with a weighted scoring table](models "Choose the decision model before seeing any scores.")

## Worked example of a compensatory score

Each score is on a 1-5 scale and is multiplied by the criterion's weight:

- *Structured interview:* weight 35%, score 4.2, weighted 1.47
- *Work sample:* weight 30%, score 4.6, weighted 1.38
- *Assessment test:* weight 20%, score 3.8, weighted 0.76
- *References:* weight 15%, score 4.0, weighted 0.60

Total: 1.47 + 1.38 + 0.76 + 0.60 = 4.21 out of 5.

*Example of a multiple-hurdle process:* applicants first pass a résumé screen, then a typing test of at least 40 words per minute, then a panel interview. Failing any stage ends the application, even if the other scores are excellent.
`,
    },
    {
      title: "Thresholds Filter, Competencies Explain, Fit Contextualizes",
      body: `
- **Cut scores** are the minimum acceptable performance used to filter candidates. Set them from job evidence, not convenience.
- **Fit:** person-job fit asks "Can and will they do the work?" Person-organization fit asks "Can both thrive together?"

## Competency rating scale

1. Emerging
2. Developing
3. Capable
4. Strong
5. Exceptional

![Five-point competency rating scale from Emerging to Exceptional](cutscores "Cut scores, a five-point competency scale, and fit.")

Use anchored behavioral evidence. A rating is a structured judgment, not a fact detached from context.
`,
    },
    {
      title: "Write the Recommendation the Evidence Deserves",
      body: `
A **hiring recommendation** should follow four steps:

1. Integrate evidence across methods.
2. Name strengths and material risks.
3. Use neutral, bias-aware language.
4. End with an actionable decision.

![An HR specialist presenting candidate evidence on a board](recommend "A recommendation integrates evidence and ends with a decision.")

*Sample recommendation:*

> "The candidate demonstrates strong job-relevant problem solving and dependable collaboration across interview and work-sample evidence. Recommend proceeding, with a structured onboarding plan for the identified systems gap."
`,
    },
    {
      title: "Part 2: Recruitment Starts the Development Journey",
      body: `
*Part 2: Recruitment, training, and employee development.*

The talent journey: attract → select → diagnose gaps → develop → perform.

![The talent journey from attract to perform](journey "Attract, select, diagnose gaps, develop, perform.")

Selection data should not disappear after hiring. Competency gaps become onboarding priorities; strengths shape role assignments; strategic alignment turns hiring into long-term capability.
`,
    },
    {
      title: "Training Needs Analysis",
      body: `
A **training needs analysis** (TNA) asks three different questions:

1. **Organizational analysis:** Where must capability improve to achieve strategy?
2. **Task analysis:** What knowledge, skills, and behaviors does the work require?
3. **Person analysis:** Who needs what development, and why?

![Three levels of training needs analysis: organization, task, person](tna "Organization, task, and person analysis.")

Targeted diagnosis prevents generic training and makes evaluation meaningful.

*Example:* A bank wants to grow its digital banking (organization). Tellers must now guide customers through the mobile app (task). New hires whose selection scores showed weak app knowledge are prioritized for training (person).
`,
    },
    {
      title: "Early Support Converts Potential into Performance",
      body: `
- **Onboarding** builds role clarity, cultural connection, tools access, and relationships from day one.
- **Probationary development** means coaching, observing, and documenting progress through frequent two-way feedback.

![New employees in an onboarding session with a facilitator](onboarding "Onboarding and probation turn potential into performance.")

*Philippine note:* under the Labor Code, probationary employment generally may not exceed six months, so development and feedback during this period should be planned and documented.
`,
    },
    {
      title: "Build a Culture Where Learning Travels",
      body: `
Formal learning builds capability. **Coaching** improves performance now. **Mentoring** expands perspective over time.

Learning methods include:

- Workshops
- E-learning
- Simulations
- Coaching
- Mentoring

![An employee learning at a laptop while colleagues collaborate](culture "Formal learning, coaching, and mentoring work together.")
`,
    },
    {
      title: "Grow People, and the Pipeline Grows with Them",
      body: `
Development path: current role → target capability → stretch experience → ready-now leader.

- An **individual development plan** (IDP) is a personalized roadmap of goals, experiences, support, and evidence of progress.
- A **succession pipeline** is a disciplined view of future roles, readiness, risk, and development investment.

![Development path from current role to ready-now leader, with IDP and succession pipeline](pipeline "From current role to ready-now leader.")
`,
    },
    {
      title: "Selection and Development Are One Talent System",
      body: `
1. *Profile:* combine multiple sources.
2. *Decide:* use structured models.
3. *Develop:* coach from identified gaps.
4. *Sustain:* align IDPs and succession.

![The four-step talent system: profile, decide, develop, sustain](system "Fair evidence in. Purposeful growth out.")

Fair evidence in. Purposeful growth out.

Thank you for your attention! Questions?
`,
    },
  ],
  glossary: [
    { term: "integrated profile", section: 1, definition: "A holistic candidate profile combining five evidence streams: interview, résumé, test, work sample, and references." },
    { term: "multiple-hurdle model", section: 2, definition: "A decision model with sequential cutoffs: candidates must pass each stage before advancing." },
    { term: "compensatory model", section: 2, definition: "A decision model in which strength in one area can offset weakness in another, usually through weighted scores." },
    { term: "Cut scores", section: 3, definition: "The minimum acceptable performance used to filter candidates, set from job evidence." },
    { term: "hiring recommendation", section: 4, definition: "A written conclusion that integrates evidence, names strengths and risks, uses neutral language, and ends with an actionable decision." },
    { term: "training needs analysis", section: 6, definition: "TNA: diagnosing development needs at three levels: organization, task, and person." },
    { term: "Organizational analysis", section: 6, definition: "TNA level asking where capability must improve to achieve strategy." },
    { term: "Task analysis", section: 6, definition: "TNA level asking what knowledge, skills, and behaviors the work requires." },
    { term: "Person analysis", section: 6, definition: "TNA level asking who needs what development, and why." },
    { term: "Onboarding", section: 7, definition: "Building role clarity, cultural connection, tools access, and relationships from day one." },
    { term: "Probationary development", section: 7, definition: "Coaching, observing, and documenting a new hire's progress through frequent two-way feedback." },
    { term: "Coaching", section: 8, definition: "Development that improves performance now." },
    { term: "Mentoring", section: 8, definition: "Development that expands perspective over time." },
    { term: "individual development plan", section: 9, definition: "IDP: a personalized roadmap of goals, experiences, support, and evidence of progress." },
    { term: "succession pipeline", section: 9, definition: "A disciplined view of future roles, readiness, risk, and development investment." },
  ],
  questions: [
    { type: "multiple_choice", section: 1, prompt: "Which is NOT one of the five evidence streams in an integrated profile?", choices: ["Interview", "Résumé", "Work sample", "Social media popularity"], correct: 3, explanation: "The five streams are interview, résumé, test, work sample, and references." },
    { type: "true_false", section: 1, prompt: "In integrated profiling, a single measure should dominate the decision.", answer: false, explanation: "No single measure should dominate the decision." },
    { type: "multiple_choice", section: 2, prompt: "In which model must candidates pass each stage before advancing?", choices: ["Compensatory", "Multiple-hurdle", "Holistic", "Random"], correct: 1, explanation: "Multiple-hurdle: sequential cutoffs." },
    { type: "multiple_choice", section: 2, prompt: "In which model can strength in one area offset weakness in another?", choices: ["Multiple-hurdle", "Compensatory", "Cut score", "ASA"], correct: 1, explanation: "Compensatory: strengths offset weaknesses." },
    { type: "multiple_choice", section: 2, prompt: "In the worked example, the structured interview has a weight of 35% and a score of 4.2. What is its weighted score?", choices: ["1.20", "1.47", "3.50", "4.20"], correct: 1, explanation: "0.35 × 4.2 = 1.47." },
    { type: "identification", section: 2, prompt: "What was the total weighted score (out of 5) in the compensatory example?", answer: "4.21", accepted: ["4.21/5", "4.21 out of 5"], explanation: "1.47 + 1.38 + 0.76 + 0.60 = 4.21." },
    { type: "true_false", section: 2, prompt: "The decision model should be chosen before seeing the scores.", answer: true, explanation: "Choose the model before seeing the scores." },
    { type: "multiple_choice", section: 3, prompt: "Cut scores should be set from:", choices: ["Convenience", "Job evidence", "The number of applicants", "The manager's preference"], correct: 1, explanation: "Set cut scores from job evidence, not convenience." },
    { type: "multiple_choice", section: 3, prompt: "On the five-point competency scale, what is level 3?", choices: ["Developing", "Capable", "Strong", "Exceptional"], correct: 1, explanation: "1 Emerging, 2 Developing, 3 Capable, 4 Strong, 5 Exceptional." },
    { type: "multiple_choice", section: 3, prompt: "\"Can both thrive together?\" is the question asked by:", choices: ["Person-job fit", "Person-organization fit", "Cut scores", "Task analysis"], correct: 1, explanation: "P-O fit asks whether both can thrive together; P-J fit asks whether they can and will do the work." },
    { type: "multiple_choice", section: 4, prompt: "What should a hiring recommendation end with?", choices: ["A list of the candidate's hobbies", "An actionable decision", "The interviewer's personal opinion", "The candidate's salary history"], correct: 1, explanation: "Step 4: end with an actionable decision." },
    { type: "true_false", section: 4, prompt: "A recommendation should use neutral, bias-aware language.", answer: true, explanation: "Step 3: use neutral, bias-aware language." },
    { type: "multiple_choice", section: 5, prompt: "What is the correct order of the talent journey?", choices: ["Select → attract → develop → perform → diagnose gaps", "Attract → select → diagnose gaps → develop → perform", "Develop → attract → select → perform → diagnose gaps", "Perform → develop → select → attract → diagnose gaps"], correct: 1, explanation: "Attract → select → diagnose gaps → develop → perform." },
    { type: "true_false", section: 5, prompt: "Selection data should be discarded once the candidate is hired.", answer: false, explanation: "Selection data should not disappear: gaps become onboarding priorities." },
    { type: "multiple_choice", section: 6, prompt: "\"Who needs what development, and why?\" is which level of training needs analysis?", choices: ["Organization", "Task", "Person", "Team"], correct: 2, explanation: "Person analysis." },
    { type: "identification", section: 6, prompt: "What does TNA stand for?", answer: "Training needs analysis", accepted: ["Training needs assessment"], explanation: "TNA is training needs analysis." },
    { type: "multiple_choice", section: 7, prompt: "Coaching, observing, and documenting progress with frequent two-way feedback describes:", choices: ["Onboarding", "Probationary development", "Succession planning", "Recruitment marketing"], correct: 1, explanation: "Probationary development." },
    { type: "multiple_choice", section: 8, prompt: "According to the lesson, which method \"improves performance now\"?", choices: ["Formal learning", "Coaching", "Mentoring", "Simulations"], correct: 1, explanation: "Coaching improves performance now; mentoring expands perspective over time." },
    { type: "identification", section: 9, prompt: "What is a personalized roadmap of goals, experiences, support, and evidence of progress called?", answer: "Individual development plan", accepted: ["IDP", "Individual Development Plan (IDP)"], explanation: "That is an individual development plan (IDP)." },
    { type: "multiple_choice", section: 10, prompt: "What are the four steps of the integrated talent system?", choices: ["Profile, decide, develop, sustain", "Attract, select, attrit, retain", "Define, assess, score, decide", "Source, screen, assess, select"], correct: 0, explanation: "Profile → decide → develop → sustain." },
  ],
  flashcards: [
    { front: "Five evidence streams", back: "Interview, résumé, test, work sample, references." },
    { front: "Multiple-hurdle vs. compensatory model", back: "Multiple-hurdle: sequential cutoffs, must pass each stage. Compensatory: strengths offset weaknesses via weighted totals." },
    { front: "Compensatory example weights", back: "Structured interview 35%, work sample 30%, assessment test 20%, references 15%. Total in example: 4.21/5." },
    { front: "Five-point competency scale", back: "1 Emerging, 2 Developing, 3 Capable, 4 Strong, 5 Exceptional." },
    { front: "Four steps of a hiring recommendation", back: "Integrate evidence across methods; name strengths and material risks; use neutral, bias-aware language; end with an actionable decision." },
    { front: "Talent journey", back: "Attract → select → diagnose gaps → develop → perform." },
    { front: "Three levels of training needs analysis", back: "Organization (where must capability improve?), task (what does the work require?), person (who needs what, and why?)." },
    { front: "Formal learning vs. coaching vs. mentoring", back: "Formal learning builds capability. Coaching improves performance now. Mentoring expands perspective over time." },
    { front: "IDP vs. succession pipeline", back: "IDP: personalized roadmap of goals, experiences, support, evidence of progress. Succession pipeline: view of future roles, readiness, risk, and development investment." },
    { front: "Integrated talent system", back: "Profile → decide → develop → sustain. Fair evidence in. Purposeful growth out." },
  ],
};

export default seedModule;
