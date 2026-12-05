// Week 8 — Psychometrics and Psychological Assessment in Employee Selection (source: "Week 8.pdf", 12 slides)
const seedModule = {
  week: 8,
  slug: "week-08-psychometrics-and-psychological-assessment",
  title:
    "Week 8: Psychometrics and Psychological Assessment in Employee Selection",
  subtitle: "Constructs, methods, reliability, validity, norms, and ethics",
  examPeriod: "finals",
  difficulty: "advanced",
  authors: ["Dr. Romel De Guia"],
  tags: [
    "psychometrics",
    "psychological assessment",
    "situational judgment test",
    "work samples",
    "assessment centers",
    "reliability and validity",
    "norms",
    "testing ethics",
  ],
  footer: "Recruitment and Selection | Dr. Romel De Guia | October 12, 2026",
  pdf: "Week 8.pdf",
  images: {
    cover: { page: 1 },
    measuring: { page: 2, rect: [840, 105, 525, 599] },
    constructs: { page: 3 },
    methods: { page: 4 },
    sjt: { page: 5, rect: [697, 0, 742, 810] },
    depth: { page: 6 },
    reliable: { page: 7 },
    norms: { page: 8 },
    ethics: { page: 9, rect: [937, 60, 428, 375] },
    practice: { page: 11 },
  },
  sections: [
    {
      title: "What Are We Measuring?",
      body: `
- **Psychometrics** is the science of measuring mental capacities and processes.
- **Psychological assessment** is a systematic evaluation of characteristics relevant to job performance.

![A psychologist administering an assessment to an applicant](measuring "Assessment brings measurement into selection.")

Better measurement increases fairness, accuracy, and predictive power.
`,
    },
    {
      title: "Four Constructs, One Fuller Picture",
      body: `
A **construct** is the characteristic a test is designed to measure. Selection commonly measures four:

- **Aptitude:** natural capacity for learning and problem-solving.
- **Ability:** acquired skills and competencies.
- **Personality:** enduring behavioral and emotional patterns.
- **Integrity:** trustworthiness and ethical consistency.

![Icons for the four constructs: aptitude, ability, personality, integrity](constructs "Aptitude, ability, personality, and integrity.")

*Example:* For a bank teller, an aptitude test checks numerical reasoning, an ability test checks cash-handling accuracy, a personality measure checks conscientiousness, and an integrity test checks honesty with money.
`,
    },
    {
      title: "Three Ways to See Potential in Action",
      body: `
- *Situational judgment:* scenario-based choices reveal decision making.
- *Work samples:* practical tasks simulate real job duties.
- *Assessment centers:* exercises and interviews combine multiple perspectives.

![Illustrations of situational judgment, work samples, and assessment centers](methods "Three performance-based assessment methods.")
`,
    },
    {
      title: "Situational Judgment Tests",
      body: `
**Situational judgment tests** (SJTs) present realistic, job-related scenarios and ask candidates to choose, or rank, the best response.

![A candidate thinking through workplace scenarios](sjt "SJTs measure judgment in context.")

## Why it works

Judgment and problem-solving are measured in context, not in abstraction.

*Sample SJT item:* "A customer is shouting because a delivery is late. What is the BEST response? (a) Tell them it is not your fault. (b) Apologize, check the order status, and give a realistic update. (c) Transfer the call to your supervisor immediately. (d) Ask them to call back later." The best response is (b).
`,
    },
    {
      title: "Depth or Breadth? Work Samples vs. Assessment Centers",
      body: `
## Option 1: direct job tasks

**Work samples** are direct job tasks.

- Focused • faster • lower cost
- High **face validity** (the test obviously looks related to the job)

## Option 2: multiple exercises and raters

An **assessment center** uses multiple exercises and multiple raters.

- Broad • longer • higher cost
- Strong predictive validity

![Comparison of work samples and assessment centers](depth "Work samples go deep; assessment centers go broad.")

*Example:* A graphic designer applicant creates a poster in one hour (work sample). A management trainee goes through a group discussion, an in-basket exercise, a presentation, and an interview rated by several assessors (assessment center).
`,
    },
    {
      title: "Reliable Is Not the Same as Valid",
      body: `
- **Reliability** means consistent scores across time, forms, or raters.
- **Validity** means the test accurately measures what it intends to measure.

A test can be reliable (consistent) without being valid (accurate), but it cannot be valid without being reliable.

![Diagram contrasting reliability (consistent) and validity (accurate)](reliable "Reliable ≠ valid.")

## Three types of validity

- **Content validity:** the test covers the actual content of the job.
- **Criterion-related validity:** test scores correlate with a job outcome such as performance ratings.
- **Construct validity:** the test truly measures the intended trait or ability.

*Example:* A bathroom scale that always reads 2 kg too heavy is reliable (same reading every time) but not valid (not accurate).
`,
    },
    {
      title: "Scores Need Context: Norms and Standardization",
      body: `
- **Norms** are reference data that show how an individual compares with a relevant group.
- **Standardization** means uniform administration and scoring, which make comparisons fair and meaningful.

![Example norm-group distribution shaped like a bell curve, with scores from 55 to 145](norms "Example norm-group distribution.")

*Example:* A raw score of 32 out of 50 means little by itself. If the norm group of applicants for the same job averaged 25, the score is above average.
`,
    },
    {
      title: "Ethics Is the Guardrail",
      body: `
> "Ethics is knowing the difference between what you have a right to do and what is right to do." (Potter Stewart)

Ethical testing requires:

- Informed consent
- Confidentiality
- Fairness and non-discrimination
- Appropriate test use and interpretation

![A balance scale and a locked folder, symbols of ethics and confidentiality](ethics "Ethics protects fairness and compliance.")
`,
    },
    {
      title: "Five Ideas to Keep and Turning Evidence into Practice",
      body: `
## Five ideas to keep

1. Psychometrics improves selection accuracy.
2. Measure aptitude, ability, personality, and integrity.
3. Match the method to the evidence needed.
4. Reliability and validity make scores defensible.
5. Ethics protects fairness and compliance.

## Turn evidence into practice

1. Integrate validated tools.
2. Train assessors.
3. Refresh norms continuously.
4. Be transparent with candidates.

![Four steps to put assessment into practice](practice "Validated. Skilled. Current. Transparent.")

Validated. Skilled. Current. Transparent.

Thank you for your attention! Questions and discussion welcome.
`,
    },
  ],
  glossary: [
    {
      term: "Psychometrics",
      section: 1,
      definition: "The science of measuring mental capacities and processes.",
    },
    {
      term: "Psychological assessment",
      section: 1,
      definition:
        "A systematic evaluation of characteristics relevant to job performance.",
    },
    {
      term: "construct",
      section: 2,
      definition:
        "The characteristic a test is designed to measure, such as aptitude or personality.",
    },
    {
      term: "Aptitude",
      section: 2,
      definition: "Natural capacity for learning and problem-solving.",
    },
    {
      term: "Ability",
      section: 2,
      definition: "Acquired skills and competencies.",
    },
    {
      term: "Personality",
      section: 2,
      definition: "Enduring behavioral and emotional patterns.",
    },
    {
      term: "Integrity",
      section: 2,
      definition: "Trustworthiness and ethical consistency.",
    },
    {
      term: "Situational judgment tests",
      section: 4,
      definition:
        "SJTs: realistic, job-related scenarios in which candidates choose or rank the best response.",
    },
    {
      term: "Work samples",
      section: 5,
      definition:
        "Direct job tasks that simulate real duties: focused, faster, lower cost, with high face validity.",
    },
    {
      term: "face validity",
      section: 5,
      definition:
        "The degree to which a test obviously looks related to the job.",
    },
    {
      term: "assessment center",
      section: 5,
      definition:
        "A method using multiple exercises and raters: broad, longer, higher cost, with strong predictive validity.",
    },
    {
      term: "Reliability",
      section: 6,
      definition: "Consistency of scores across time, forms, or raters.",
    },
    {
      term: "Validity",
      section: 6,
      definition:
        "The degree to which a test accurately measures what it intends to measure.",
    },
    {
      term: "Content validity",
      section: 6,
      definition: "The test covers the actual content of the job.",
    },
    {
      term: "Criterion-related validity",
      section: 6,
      definition:
        "Test scores correlate with a job outcome such as performance.",
    },
    {
      term: "Construct validity",
      section: 6,
      definition: "The test truly measures the intended trait or ability.",
    },
    {
      term: "Norms",
      section: 7,
      definition:
        "Reference data showing how an individual compares with a relevant group.",
    },
    {
      term: "Standardization",
      section: 7,
      definition:
        "Uniform administration and scoring that make comparisons fair and meaningful.",
    },
  ],
  questions: [
    {
      type: "identification",
      section: 1,
      prompt:
        "What is the science of measuring mental capacities and processes?",
      answer: "Psychometrics",
      explanation:
        "Psychometrics is the science of measuring mental capacities and processes.",
    },
    {
      type: "true_false",
      section: 1,
      prompt:
        "Better measurement increases fairness, accuracy, and predictive power.",
      answer: true,
      explanation: "Stated directly on the slide.",
    },
    {
      type: "multiple_choice",
      section: 2,
      prompt: '"Natural capacity for learning and problem-solving" defines:',
      choices: ["Ability", "Aptitude", "Personality", "Integrity"],
      correct: 1,
      explanation: "Aptitude is natural capacity; ability is acquired skills.",
    },
    {
      type: "multiple_choice",
      section: 2,
      prompt: '"Acquired skills and competencies" defines:',
      choices: ["Ability", "Aptitude", "Integrity", "Personality"],
      correct: 0,
      explanation: "Ability: acquired skills and competencies.",
    },
    {
      type: "multiple_choice",
      section: 2,
      prompt:
        "Which construct refers to trustworthiness and ethical consistency?",
      choices: ["Personality", "Aptitude", "Integrity", "Ability"],
      correct: 2,
      explanation: "Integrity: trustworthiness and ethical consistency.",
    },
    {
      type: "multiple_choice",
      section: 3,
      prompt:
        "Which method uses practical tasks that simulate real job duties?",
      choices: [
        "Situational judgment tests",
        "Work samples",
        "Assessment centers",
        "Personality inventories",
      ],
      correct: 1,
      explanation: "Work samples: practical tasks simulate real job duties.",
    },
    {
      type: "multiple_choice",
      section: 4,
      prompt: "In a situational judgment test, candidates:",
      choices: [
        "Perform the actual job for a day",
        "Choose or rank the best response to realistic scenarios",
        "Answer math problems",
        "Describe their personality",
      ],
      correct: 1,
      explanation: "SJTs ask candidates to choose or rank the best response.",
    },
    {
      type: "true_false",
      section: 4,
      prompt:
        "SJTs work because they measure judgment in context, not in abstraction.",
      answer: true,
      explanation: "Why it works: judgment measured in context.",
    },
    {
      type: "multiple_choice",
      section: 5,
      prompt:
        "Which method is broad, longer, higher cost, and has strong predictive validity?",
      choices: [
        "Work samples",
        "Assessment centers",
        "Reference checks",
        "Résumé screening",
      ],
      correct: 1,
      explanation:
        "Assessment centers: multiple exercises + raters; broad, longer, higher cost.",
    },
    {
      type: "identification",
      section: 5,
      prompt:
        "Work samples are noted for high ____ validity because they obviously look like the job.",
      answer: "face",
      accepted: ["face validity"],
      explanation: "Work samples have high face validity.",
    },
    {
      type: "multiple_choice",
      section: 6,
      prompt:
        "A test that gives consistent scores across time, forms, or raters is:",
      choices: ["Valid", "Reliable", "Standardized", "Normed"],
      correct: 1,
      explanation: "Reliability is consistency.",
    },
    {
      type: "true_false",
      section: 6,
      prompt: "A reliable test is always valid.",
      answer: false,
      explanation: "Reliable ≠ valid: a test can be consistent but inaccurate.",
    },
    {
      type: "multiple_choice",
      section: 6,
      prompt:
        "Test scores correlating with later job performance shows which validity?",
      choices: ["Content", "Criterion-related", "Construct", "Face"],
      correct: 1,
      explanation: "Criterion-related validity links scores to a job outcome.",
    },
    {
      type: "multiple_choice",
      section: 6,
      prompt: "Which is NOT one of the three types of validity listed?",
      choices: ["Content", "Criterion-related", "Construct", "Inter-rater"],
      correct: 3,
      explanation:
        "The slide lists content, criterion-related, and construct validity.",
    },
    {
      type: "identification",
      section: 7,
      prompt:
        "What are reference data that show how an individual compares with a relevant group?",
      answer: "Norms",
      accepted: ["Norm"],
      explanation: "Norms provide comparison data.",
    },
    {
      type: "multiple_choice",
      section: 7,
      prompt: "Uniform administration and scoring of tests is called:",
      choices: ["Validation", "Standardization", "Norming", "Triangulation"],
      correct: 1,
      explanation: "Standardization makes comparisons fair and meaningful.",
    },
    {
      type: "multiple_choice",
      section: 8,
      prompt:
        'Who said, "Ethics is knowing the difference between what you have a right to do and what is right to do"?',
      choices: [
        "Potter Stewart",
        "Frederick Taylor",
        "Abraham Maslow",
        "Elton Mayo",
      ],
      correct: 0,
      explanation: "The quote is from Potter Stewart.",
    },
    {
      type: "multiple_choice",
      section: 8,
      prompt: "Which is NOT one of the ethical guardrails of testing?",
      choices: [
        "Informed consent",
        "Confidentiality",
        "Fairness and non-discrimination",
        "Sharing scores publicly",
      ],
      correct: 3,
      explanation:
        "Guardrails: informed consent, confidentiality, fairness, appropriate use and interpretation.",
    },
    {
      type: "true_false",
      section: 9,
      prompt: "Norms should be set once and never refreshed.",
      answer: false,
      explanation: "Refresh norms continuously.",
    },
    {
      type: "multiple_choice",
      section: 9,
      prompt: "Which motto summarizes turning evidence into practice?",
      choices: [
        "Validated. Skilled. Current. Transparent.",
        "Fast. Cheap. Easy. Simple.",
        "Recruit. Select. Train. Retain.",
        "Plan. Do. Check. Act.",
      ],
      correct: 0,
      explanation: "Validated. Skilled. Current. Transparent.",
    },
  ],
  flashcards: [
    {
      front: "Psychometrics vs. psychological assessment",
      back: "Psychometrics: the science of measuring mental capacities and processes. Psychological assessment: systematic evaluation of characteristics relevant to job performance.",
    },
    {
      front: "Four constructs measured in selection",
      back: "Aptitude (natural capacity), ability (acquired skills), personality (enduring patterns), integrity (trustworthiness).",
    },
    {
      front: "Three ways to see potential in action",
      back: "Situational judgment tests, work samples, assessment centers.",
    },
    {
      front: "Work samples vs. assessment centers",
      back: "Work samples: direct tasks; focused, faster, lower cost; high face validity. Assessment centers: multiple exercises + raters; broad, longer, higher cost; strong predictive validity.",
    },
    {
      front: "Reliability vs. validity",
      back: "Reliability: consistent scores across time, forms, or raters. Validity: accurately measures what it intends to measure.",
    },
    {
      front: "Three types of validity",
      back: "Content, criterion-related, construct.",
    },
    {
      front: "Norms vs. standardization",
      back: "Norms: reference data for comparison with a group. Standardization: uniform administration and scoring.",
    },
    {
      front: "Ethical guardrails of testing",
      back: "Informed consent, confidentiality, fairness and non-discrimination, appropriate test use and interpretation.",
    },
    {
      front: "Five ideas to keep (Week 8)",
      back: "Psychometrics improves accuracy; measure aptitude, ability, personality, integrity; match method to evidence; reliability and validity make scores defensible; ethics protects fairness.",
    },
  ],
};

export default seedModule;
