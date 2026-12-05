// Week 4 — Who Gets Hired? Psychological Theories of Employee Selection (source: "Week 4.pdf", 15 slides)
const seedModule = {
  week: 4,
  slug: "week-04-psychological-theories-of-employee-selection",
  title: "Week 4: Who Gets Hired? Psychological Theories of Employee Selection",
  subtitle: "Fit, traits, motivation, and social dynamics in selection decisions",
  examPeriod: "midterms",
  difficulty: "intermediate",
  authors: ["Dr. Romel De Guia"],
  tags: ["employee selection", "person-environment fit", "personality", "motivation", "expectancy theory", "organizational justice", "psychological contract", "I/O psychology theory"],
  footer: "Psychology Elective 4 | Week 4 | Theories → Better Decisions",
  pdf: "Week 4.pdf",
  images: {
    cover: { page: 1 },
    pjfit: { page: 3 },
    pofit: { page: 4, rect: [747, 315, 639, 360] },
    bigfive: { page: 5 },
    expectancy: { page: 8 },
    exchange: { page: 9 },
    asa: { page: 11 },
    justice: { page: 12 },
    contract: { page: 13, rect: [744, 315, 653, 367] },
  },
  sections: [
    {
      title: "Why Theory Matters",
      body: `
Selection is not simply choosing the "best" person. Theory reveals what *best* means: for the work, the culture, and the relationship.

- **Fit:** alignment between person, role, and organization.
- **Differences:** traits, ability, and motivation predict behavior.
- **Dynamics:** signals, fairness, and reciprocity shape decisions.

Theories → better decisions.
`,
    },
    {
      title: "Person-Job Fit",
      body: `
**Person-job fit** asks: does the person match what the job requires, and does the job provide what the person needs?

- *Person:* skills, abilities, needs.
- *Job:* demands, rewards.

It has two forms:

- **Demands-abilities fit:** the person's skills and abilities match the job's demands.
- **Needs-supplies fit:** the job's rewards supply what the person needs.

![Diagram linking Person (skills, abilities, needs) to Job (demands, rewards) through demands-abilities and needs-supplies fit](pjfit "Person-job fit: demands-abilities and needs-supplies.")

*Example:* A technical hire succeeds when tested skills map directly to critical tasks, not merely an impressive résumé.
`,
    },
    {
      title: "Person-Organization Fit",
      body: `
**Person-organization fit** is the match between a person and the organization's values and ways of working. Shared values and compatible ways of working can strengthen satisfaction and commitment, but "culture fit" must not become a proxy for sameness.

![Colleagues discussing ideas around a wall of sticky notes](pofit "Different organizations reward different ways of working.")

- *Startup:* ambiguity tolerance; speed and experimentation.
- *Traditional firm:* structure; consistency and formal process.

The rule: align values, not identities.
`,
    },
    {
      title: "Traits Predict Patterns",
      body: `
Stable **individual differences** help explain how people tend to behave, not what they will do in every situation.

The **Big Five** personality traits (OCEAN):

- *O:* Openness, being curious and open to new ideas.
- *C:* **Conscientiousness**, being organized, dependable, and achievement-oriented.
- *E:* Extraversion, being sociable and energized by others.
- *A:* Agreeableness, being cooperative and considerate.
- *N:* **Emotional stability**, being calm and resilient under pressure (the opposite pole of neuroticism).

![Bar chart of the Big Five personality traits, with conscientiousness highlighted](bigfive "The Big Five traits; conscientiousness is the most consistent predictor of job performance.")

*Beyond personality:* **cognitive ability** and **emotional intelligence** also predict behavior at work.
`,
    },
    {
      title: "Measure What Matters",
      body: `
Assessment quality depends on job relevance, **predictive validity**, and fair use, not the sophistication of the test alone.

- *Ability:* a strong predictor of learning and performance. Watch **adverse impact** (when a test screens out one group at a much higher rate than others).
- *Personality:* job-specific traits add context. Avoid broad stereotypes.
- *Governance:* validate, document, and monitor. Meet legal standards.
`,
    },
    {
      title: "Motivation Is a Match",
      body: `
Recruitment should discover what energizes the candidate, and test whether the role can credibly supply it.

- **Intrinsic motivation:** meaning, mastery, autonomy.
- **Extrinsic motivation:** pay, status, rewards.
- *Outcome:* engagement and retention.

*Example:* A candidate who lights up when talking about mentoring others may thrive in a role with coaching duties even if the salary is only average.
`,
    },
    {
      title: "Expectancy Theory",
      body: `
**Expectancy theory** (Victor Vroom) says motivation rises when all three links are believable. If any term approaches zero, the whole equation weakens.

- **Expectancy** (E): effort → performance.
- **Instrumentality** (I): performance → reward.
- **Valence** (V): the reward is valued.

> Motivation = Expectancy × Instrumentality × Valence

![Expectancy theory shown as E times I times V](expectancy "Motivation = E × I × V.")

The practical lesson: set clear, realistic performance-reward links.
`,
    },
    {
      title: "Relationships Begin Before Day One",
      body: `
Every recruitment interaction contributes to a developing exchange relationship. This is **social exchange theory** applied to hiring.

- *Organization gives:* support, honesty, respect.
- *Candidate gives:* trust, effort, commitment.
- The two are linked by **perceived support** and **reciprocity**.

![Diagram of the exchange between organization and candidate, linked by perceived support and reciprocity](exchange "Social exchange in recruitment.")

A responsive, respectful hiring process can increase offer acceptance before compensation changes at all.
`,
    },
    {
      title: "Hiring Is a Signal System",
      body: `
**Signaling theory** explains that when information is incomplete, candidates and employers infer hidden qualities from observable cues.

- *Résumé:* candidate → employer.
- *Interview:* both directions.
- *Employer brand:* employer → candidate.

Consistency across touchpoints makes the signal credible.
`,
    },
    {
      title: "The ASA Flywheel",
      body: `
The **attraction-selection-attrition** (ASA) model (Benjamin Schneider): organizations become more like the people who enter, and unlike those who leave.

1. **Attract:** people seek compatible places.
2. **Select:** organizations choose compatible people.
3. **Attrit:** misfits are more likely to exit.

![The ASA flywheel: attract, select, attrit](asa "The attraction-selection-attrition cycle.")

*Critical risk:* cultural fit can compound **homogeneity**. Select for shared values while protecting diversity of perspective.
`,
    },
    {
      title: "Fairness Is Part of the Outcome",
      body: `
Candidates judge not only what decision was made, but how, and how they were treated. This is **organizational justice**.

1. **Distributive justice:** Was the outcome fair?
2. **Procedural justice:** Was the process consistent?
3. **Interactional justice:** Was I treated with dignity?

![Three types of fairness: distributive, procedural, interactional](justice "The three dimensions of fairness in selection.")

How to build fairness: use structured criteria, explain timelines, train interviewers, and provide respectful closure.
`,
    },
    {
      title: "The Unwritten Deal: The Psychological Contract",
      body: `
Beyond the formal contract sits a psychological one. The **psychological contract** is the set of beliefs about what each party has promised to give and receive.

- *Promise:* growth, flexibility, support.
- *Breach:* disengagement → distrust → turnover.

![A recruiter and candidate in conversation across a table](contract "Recruitment messages create promises the job must keep.")

Recruit honestly. Document commitments. Align the hiring message with lived reality.

*Example:* If recruiters promise "flexible hours" but the new hire is required on-site every day, the hire experiences a **contract breach**, even though nothing in the written contract was broken.
`,
    },
    {
      title: "From Theory to Practice",
      body: `
A defensible selection system combines evidence, context, and continuous learning.

1. *Triangulate:* use multiple job-relevant methods.
2. *Debias:* structure decisions; protect diversity.
3. *Govern:* meet legal and ethical standards.
4. *Learn:* track outcomes and adapt.

Holistic. Fair. Evidence-based.

## Questions and discussion

> Which theory most changes how you would design a selection process, and why?

*Next:* from selection decisions to employee experience.
`,
    },
  ],
  glossary: [
    { term: "Person-job fit", section: 2, definition: "The match between a person and a job: whether the person meets the job's demands and the job supplies what the person needs." },
    { term: "Demands-abilities fit", section: 2, definition: "Form of person-job fit in which the person's skills and abilities match the job's demands." },
    { term: "Needs-supplies fit", section: 2, definition: "Form of person-job fit in which the job's rewards supply what the person needs." },
    { term: "Person-organization fit", section: 3, definition: "The match between a person and an organization's values and ways of working." },
    { term: "Big Five", section: 4, definition: "The five broad personality traits (OCEAN): openness, conscientiousness, extraversion, agreeableness, and emotional stability." },
    { term: "Conscientiousness", section: 4, definition: "Big Five trait of being organized, dependable, and achievement-oriented; the most consistent personality predictor of job performance." },
    { term: "predictive validity", section: 5, definition: "How well an assessment's scores forecast later job performance." },
    { term: "adverse impact", section: 5, definition: "When a selection tool screens out members of one group at a substantially higher rate than others." },
    { term: "Intrinsic motivation", section: 6, definition: "Motivation from the work itself: meaning, mastery, and autonomy." },
    { term: "Extrinsic motivation", section: 6, definition: "Motivation from external rewards: pay, status, and rewards." },
    { term: "Expectancy theory", section: 7, definition: "Vroom's theory: motivation = expectancy × instrumentality × valence; if any link nears zero, motivation weakens." },
    { term: "Expectancy", section: 7, definition: "The belief that effort leads to performance." },
    { term: "Instrumentality", section: 7, definition: "The belief that performance leads to reward." },
    { term: "Valence", section: 7, definition: "The value a person places on the reward." },
    { term: "social exchange theory", section: 8, definition: "The view that relationships develop through reciprocal exchange; in recruitment, organizational support earns candidate trust and commitment." },
    { term: "Signaling theory", section: 9, definition: "When information is incomplete, candidates and employers infer hidden qualities from observable cues such as résumés, interviews, and employer brand." },
    { term: "attraction-selection-attrition", section: 10, definition: "Schneider's ASA model: people are attracted to, selected by, and stay in organizations that fit them, making organizations more homogeneous over time." },
    { term: "Distributive justice", section: 11, definition: "Perceived fairness of the outcome." },
    { term: "Procedural justice", section: 11, definition: "Perceived fairness and consistency of the process." },
    { term: "Interactional justice", section: 11, definition: "Perceived fairness of interpersonal treatment: being treated with dignity." },
    { term: "psychological contract", section: 12, definition: "The unwritten beliefs about what employer and employee have promised to give and receive." },
  ],
  questions: [
    { type: "multiple_choice", section: 1, prompt: "According to the lesson, the three lenses theory brings to selection are:", choices: ["Fit, differences, dynamics", "Pay, status, rewards", "Source, screen, select", "Define, assess, score"], correct: 0, explanation: "Fit, differences, and dynamics." },
    { type: "multiple_choice", section: 2, prompt: "A job's rewards supplying what a person needs is called:", choices: ["Demands-abilities fit", "Needs-supplies fit", "Person-organization fit", "Valence"], correct: 1, explanation: "Needs-supplies fit: the job supplies what the person needs." },
    { type: "true_false", section: 2, prompt: "A technical hire succeeds mainly because of an impressive résumé rather than tested skills that map to critical tasks.", answer: false, explanation: "Success comes when tested skills map to critical tasks, not merely an impressive résumé." },
    { type: "identification", section: 3, prompt: "What type of fit concerns shared values and compatible ways of working with the organization?", answer: "Person-organization fit", accepted: ["P-O fit", "Person organization fit"], explanation: "Person-organization fit concerns shared values and ways of working." },
    { type: "multiple_choice", section: 3, prompt: "What is the main warning about \"culture fit\"?", choices: ["It is illegal", "It must not become a proxy for sameness", "It only applies to startups", "It replaces skills testing"], correct: 1, explanation: "Culture fit must not become a proxy for sameness: align values, not identities." },
    { type: "multiple_choice", section: 4, prompt: "In the Big Five (OCEAN), what does the N stand for in this lesson?", choices: ["Narcissism", "Neutrality", "Emotional stability", "Novelty seeking"], correct: 2, explanation: "N is shown as emotional stability (the opposite pole of neuroticism)." },
    { type: "true_false", section: 4, prompt: "Traits explain how people tend to behave, not what they will do in every situation.", answer: true, explanation: "Stable individual differences explain tendencies, not every situation." },
    { type: "multiple_choice", section: 5, prompt: "When using ability tests, what should selectors watch for?", choices: ["Adverse impact", "High face validity", "Too many applicants", "Interviewer fatigue"], correct: 0, explanation: "Ability is a strong predictor, but watch adverse impact." },
    { type: "multiple_choice", section: 6, prompt: "Which is an example of intrinsic motivation?", choices: ["Pay", "Status", "Mastery", "Bonuses"], correct: 2, explanation: "Intrinsic: meaning, mastery, autonomy. Extrinsic: pay, status, rewards." },
    { type: "multiple_choice", section: 7, prompt: "In expectancy theory, the belief that performance leads to reward is:", choices: ["Expectancy", "Instrumentality", "Valence", "Equity"], correct: 1, explanation: "Instrumentality: performance → reward." },
    { type: "identification", section: 7, prompt: "In expectancy theory, what term means the reward is valued?", answer: "Valence", explanation: "Valence: the reward is valued." },
    { type: "true_false", section: 7, prompt: "In expectancy theory, if any of the three terms approaches zero, motivation weakens.", answer: true, explanation: "The terms multiply, so any near-zero term weakens the whole equation." },
    { type: "multiple_choice", section: 8, prompt: "What can a responsive, respectful hiring process increase even before compensation changes?", choices: ["Turnover", "Offer acceptance", "Adverse impact", "Homogeneity"], correct: 1, explanation: "A respectful process can increase offer acceptance before compensation changes." },
    { type: "multiple_choice", section: 9, prompt: "In signaling theory, which signal flows in BOTH directions?", choices: ["Résumé", "Interview", "Employer brand", "Job ad"], correct: 1, explanation: "Résumé: candidate → employer. Interview: both directions. Employer brand: employer → candidate." },
    { type: "identification", section: 10, prompt: "What does ASA stand for?", answer: "Attraction-selection-attrition", accepted: ["Attraction selection attrition", "Attract select attrit", "Attract, select, attrit"], explanation: "ASA: attraction, selection, attrition." },
    { type: "multiple_choice", section: 10, prompt: "What is the critical risk of the ASA flywheel?", choices: ["Too much diversity", "Cultural fit can compound homogeneity", "Higher salaries", "Fewer applicants"], correct: 1, explanation: "Cultural fit can compound homogeneity; protect diversity of perspective." },
    { type: "multiple_choice", section: 11, prompt: "\"Was I treated with dignity?\" refers to which type of justice?", choices: ["Distributive", "Procedural", "Interactional", "Retributive"], correct: 2, explanation: "Interactional justice concerns dignity in treatment." },
    { type: "true_false", section: 11, prompt: "Procedural justice asks whether the outcome was fair.", answer: false, explanation: "Procedural justice asks whether the process was consistent; distributive asks about the outcome." },
    { type: "identification", section: 12, prompt: "What is the unwritten set of beliefs about what each party has promised to give and receive?", answer: "Psychological contract", explanation: "This is the psychological contract." },
    { type: "multiple_choice", section: 12, prompt: "According to the lesson, a breach of the psychological contract leads to:", choices: ["Engagement → trust → promotion", "Disengagement → distrust → turnover", "Higher valence", "Better person-job fit"], correct: 1, explanation: "Breach: disengagement → distrust → turnover." },
    { type: "multiple_choice", section: 13, prompt: "Which step of theory-to-practice means \"use multiple job-relevant methods\"?", choices: ["Triangulate", "Debias", "Govern", "Learn"], correct: 0, explanation: "Triangulate: use multiple job-relevant methods." },
  ],
  flashcards: [
    { front: "Two forms of person-job fit", back: "Demands-abilities (person meets job demands) and needs-supplies (job supplies person's needs)." },
    { front: "Startup vs. traditional firm (P-O fit)", back: "Startup: ambiguity tolerance, speed, experimentation. Traditional firm: structure, consistency, formal process." },
    { front: "Big Five (OCEAN)", back: "Openness, Conscientiousness, Extraversion, Agreeableness, Emotional stability (vs. neuroticism)." },
    { front: "Measure what matters: three areas", back: "Ability (strong predictor; watch adverse impact), personality (job-specific traits; avoid stereotypes), governance (validate, document, monitor)." },
    { front: "Expectancy theory formula", back: "Motivation = Expectancy (effort → performance) × Instrumentality (performance → reward) × Valence (reward is valued)." },
    { front: "Three signals in hiring", back: "Résumé (candidate → employer), interview (both directions), employer brand (employer → candidate)." },
    { front: "ASA model steps", back: "Attract (people seek compatible places), Select (organizations choose compatible people), Attrit (misfits are more likely to exit)." },
    { front: "Three types of organizational justice", back: "Distributive (fair outcome?), procedural (consistent process?), interactional (treated with dignity?)." },
    { front: "Psychological contract breach sequence", back: "Disengagement → distrust → turnover." },
    { front: "Theory to practice: four steps", back: "Triangulate, debias, govern, learn." },
  ],
};

export default seedModule;
