// Week 10 — Modern Recruitment, Technology, Ethics and Externship Preparation (source: "Week 10.pdf", 15 slides)
const seedModule = {
  week: 10,
  slug: "week-10-modern-recruitment-technology-ethics-externship",
  title: "Week 10: Modern Recruitment, Technology, Ethics and Externship Preparation",
  subtitle: "ATS and HRIS, digital assessment, analytics, AI, data privacy, and professional ethics",
  examPeriod: "finals",
  difficulty: "advanced",
  authors: ["Dr. Romel De Guia"],
  tags: ["HR technology", "applicant tracking system", "HRIS", "recruitment analytics", "AI in recruitment", "algorithmic bias", "data privacy", "externship ethics"],
  footer: "Modern Recruitment, Technology, Ethics and Externship Preparation | Dr. Romel De Guia | November 16, 2026",
  pdf: "Week 10.pdf",
  images: {
    cover: { page: 1 },
    evolution: { page: 2 },
    ats: { page: 3 },
    platforms: { page: 4 },
    interview: { page: 5 },
    social: { page: 7 },
    analytics: { page: 8 },
    ai: { page: 9 },
    bias: { page: 10 },
    controls: { page: 12 },
  },
  sections: [
    {
      title: "Recruitment Moved from Gatekeeping to Orchestration",
      body: `
The four stages of recruitment technology:

1. *Traditional:* print ads • paper résumés.
2. *Digital:* job boards • email.
3. *Integrated:* ATS • HRIS • analytics.
4. *Intelligent:* AI-assisted decisions.

![Timeline of recruitment from traditional to intelligent, with the statistic 70%+ of organizations using an ATS](evolution "From gatekeeping to orchestration.")

*Key figure:* 70%+ of organizations use an ATS today.

## Why ethics now?

Technology scales both good judgment and poor assumptions. Transparent criteria, proportionate data use, and human accountability must evolve alongside the tools.
`,
    },
    {
      title: "ATS Manages the Funnel; HRIS Manages the Lifecycle",
      body: `
- An **applicant tracking system** (ATS) handles job posting, applicant records, résumé filtering, communication, and interview scheduling.
- A **human resource information system** (HRIS) holds central employee data, payroll, benefits, performance, learning, and workforce reporting.

## ATS workflow

1. Application
2. Parse and screen
3. Review
4. Schedule
5. Interview

![ATS vs. HRIS comparison and the five-step ATS workflow](ats "ATS workflow: configurable, auditable, and connected to the wider HR system.")

The ATS workflow is configurable, auditable, and connected to the wider HR system.

*Example:* When a candidate is hired in the ATS, their record passes to the HRIS, which then handles their payroll, benefits, and performance reviews.
`,
    },
    {
      title: "Choose Platforms for Fit, Not Reach Alone",
      body: `
- **Professional network:** relationship-led sourcing and employer brand.
- **General job board:** high volume and broad occupational reach.
- **Review platform:** reputation signals and candidate research.
- **Niche board:** specialist communities and stronger relevance.

For every platform, evaluate: fees • applicant quality • ATS integration.

![Four types of recruitment platforms](platforms "Professional networks, general job boards, review platforms, and niche boards.")
`,
    },
    {
      title: "Design the Interview Before Choosing the Camera",
      body: `
- A **live video interview** is a real-time conversation: richer interaction, but scheduling and connectivity matter.
- An **asynchronous interview** uses recorded responses: scalable and consistent, but may feel less personal.

## Digital interview process

1. Brief candidate
2. Tech check
3. Structured questions
4. Score independently
5. Debrief

![The digital interview process from briefing to debrief](interview "Consistency reduces noise; candidate comfort improves signal quality.")

Consistency reduces noise; candidate comfort improves signal quality.
`,
    },
    {
      title: "Assess the Capability the Role Actually Requires",
      body: `
## Digital assessment types

- **Cognitive tests:** reasoning and problem solving.
- **Personality measures:** work-style tendencies, not destiny.
- **Skills simulations:** job-relevant tasks and work samples.

## Three quality questions

- *Validity:* Does it predict relevant performance?
- *Reliability:* Would results remain stable?
- *Fairness:* Are outcomes equitable across groups?
`,
    },
    {
      title: "Publicly Visible Does Not Mean Ethically Relevant",
      body: `
**Social media screening** means checking candidates' online presence.

- *Common checks:* professional profiles, public posts, portfolio evidence, role-related conduct.
- *Ethical risks:* privacy intrusion, protected-class inference, **context collapse** (a post read without its original context and audience), and inconsistent judgment.
- *Policy controls:* disclose the practice, gain appropriate consent, use standardized criteria, and document decisions.

![Social media screening: common checks, ethical risks, and policy controls](social "Is the information job-relevant, necessary, consistently assessed, and lawfully obtained?")

*The test:* Is the information job-relevant, necessary, consistently assessed, and lawfully obtained?
`,
    },
    {
      title: "Recruitment Analytics Turns Activity into Evidence",
      body: `
**Recruitment analytics** uses hiring data to measure and improve recruitment.

![Bar chart comparing applicants vs. qualified candidates for network, job board, referral, and niche sources](analytics "Source volume vs. qualified candidates.")

The chart shows that the job board brings by far the most applicants (about 140) but only about 40 qualified ones, while referrals bring fewer applicants (about 50) with a much higher share qualified (about 30). Volume is not quality.

## Core metrics

- **Time-to-hire:** days from opening a role (or first contact) to accepted offer.
- **Source effectiveness:** which channels produce qualified hires.
- **Candidate quality:** how well hires meet the role's standards.
- **Offer acceptance rate:** share of offers accepted.

## Predictive use

Forecast hiring demand and identify bottlenecks, without confusing correlation with causation.
`,
    },
    {
      title: "AI Can Accelerate Judgment, Not Replace Accountability",
      body: `
## Opportunities

- Resume triage
- Candidate chatbots
- Interview support
- Faster response cycles
- Consistent administration

## Risks

- Opaque decisions
- **Automation bias** (over-trusting the machine's output)
- **Proxy discrimination** (using a neutral-looking variable, like a ZIP code, that stands in for a protected trait)
- Poor candidate recourse
- Overreliance on weak signals

![Opportunities and risks of AI in recruitment](ai "AI accelerates judgment but does not replace accountability.")
`,
    },
    {
      title: "Bias Compounds When Feedback Loops Go Unchallenged",
      body: `
**Algorithmic bias** follows a feedback loop: historical data → model choices → ranked outcomes → human decisions, which then become the next round of historical data.

![The bias feedback loop and the three ways to break it](bias "How bias compounds, and how to interrupt it.")

## How to break the loop

- *Diversify data:* inspect representation and labels.
- *Keep humans accountable:* review exceptions and impacts.
- *Audit outcomes:* test validity, drift, and disparity.

*Example:* If a company historically hired mostly men for engineering, a model trained on those hires may rank men higher, and if recruiters follow those rankings, the next year's data is even more skewed.
`,
    },
    {
      title: "Applicant Data Is Borrowed, Not Owned",
      body: `
Applicant data is governed by laws such as **GDPR** (EU), **CCPA** (California), and sector-specific rules. In the Philippines, the Data Privacy Act (RA 10173) applies.

- **Data minimization:** collect only what is necessary.
- **Purpose limitation:** use data only as disclosed.
- *Safeguard:* secure storage and transfer.
- *Enable rights:* access • correct • delete.
`,
    },
    {
      title: "Trust Depends on Visible Controls",
      body: `
The data control chain:

1. Notice and consent
2. Purpose check
3. Secure storage
4. **Role-based access**, so only people whose role requires the data can open it
5. Audit and delete

![The five-step data control chain](controls "Every access should be necessary, authorized, and traceable.")

Every access should be necessary, authorized, and traceable.
`,
    },
    {
      title: "Externship Ethics: Learn with Integrity",
      body: `
An **externship** is a short, supervised work experience at a host organization where students learn by observing and assisting.

- *Integrity:* be honest about skills, progress, and mistakes.
- *Respect:* value diversity, boundaries, and workplace dignity.
- *Independence:* disclose **conflicts of interest** and avoid exploitation.
- *Learning focus:* seek feedback; hosts provide meaningful mentorship.
`,
    },
    {
      title: "Professional Habits Make Learning Visible",
      body: `
- *Show up:* attendance • punctuality • preparedness.
- *Protect information:* confidentiality • approved tools • **clean desk** policy.
- *Work safely:* health, safety, and incident protocols.
- *Communicate early:* clarify expectations • flag issues • document.

*Example:* During an HR externship, an extern sees applicant files on a shared desk. Following clean-desk and confidentiality habits, they return the files to the locked cabinet and never discuss applicants outside the office.

## Questions?

Thank you for your attention. Questions, comments, or follow-up conversation are welcome.
`,
    },
  ],
  glossary: [
    { term: "applicant tracking system", section: 2, definition: "ATS: software for job posting, applicant records, résumé filtering, communication, and interview scheduling." },
    { term: "human resource information system", section: 2, definition: "HRIS: central system for employee data, payroll, benefits, performance, learning, and workforce reporting." },
    { term: "Niche board", section: 3, definition: "A job board for specialist communities, offering stronger relevance." },
    { term: "asynchronous interview", section: 4, definition: "An interview with recorded responses: scalable and consistent, but may feel less personal." },
    { term: "Social media screening", section: 6, definition: "Checking candidates' online presence; ethical only if the information is job-relevant, necessary, consistently assessed, and lawfully obtained." },
    { term: "context collapse", section: 6, definition: "When a post is read without its original context and audience, leading to misjudgment." },
    { term: "Recruitment analytics", section: 7, definition: "Using hiring data (time-to-hire, source effectiveness, candidate quality, offer acceptance) to measure and improve recruitment." },
    { term: "Time-to-hire", section: 7, definition: "The number of days from opening a role or first contact to an accepted offer." },
    { term: "Automation bias", section: 8, definition: "The tendency to over-trust automated or AI output." },
    { term: "Proxy discrimination", section: 8, definition: "Discrimination through a neutral-looking variable that stands in for a protected trait." },
    { term: "Algorithmic bias", section: 9, definition: "Bias that compounds through a feedback loop of historical data, model choices, ranked outcomes, and human decisions." },
    { term: "Data minimization", section: 10, definition: "Collecting only the applicant data that is necessary." },
    { term: "Purpose limitation", section: 10, definition: "Using applicant data only for the purpose disclosed." },
    { term: "Role-based access", section: 11, definition: "Limiting data access according to a person's job role, so every access is necessary and authorized." },
    { term: "externship", section: 12, definition: "A short, supervised work experience at a host organization for learning by observing and assisting." },
  ],
  questions: [
    { type: "multiple_choice", section: 1, prompt: "Which stage of recruitment technology is characterized by AI-assisted decisions?", choices: ["Traditional", "Digital", "Integrated", "Intelligent"], correct: 3, explanation: "Intelligent: AI-assisted decisions." },
    { type: "multiple_choice", section: 1, prompt: "According to the lesson, about what share of organizations use an ATS today?", choices: ["10%+", "30%+", "50%+", "70%+"], correct: 3, explanation: "70%+ of organizations use an ATS today." },
    { type: "true_false", section: 1, prompt: "Technology scales both good judgment and poor assumptions.", answer: true, explanation: "That is why ethics must evolve with the tools." },
    { type: "multiple_choice", section: 2, prompt: "Which system manages payroll, benefits, and performance across the employee lifecycle?", choices: ["ATS", "HRIS", "CRM", "LMS"], correct: 1, explanation: "ATS manages the funnel; HRIS manages the lifecycle." },
    { type: "multiple_choice", section: 2, prompt: "What is the correct ATS workflow?", choices: ["Application → parse and screen → review → schedule → interview", "Interview → review → application → schedule", "Schedule → application → interview → review", "Review → interview → parse → application"], correct: 0, explanation: "Application → parse and screen → review → schedule → interview." },
    { type: "multiple_choice", section: 3, prompt: "Which platform type offers specialist communities and stronger relevance?", choices: ["General job board", "Niche board", "Review platform", "Professional network"], correct: 1, explanation: "Niche boards: specialist communities and stronger relevance." },
    { type: "multiple_choice", section: 3, prompt: "Which three factors should be evaluated for every recruitment platform?", choices: ["Fees, applicant quality, ATS integration", "Logo, color, font", "Number of followers, likes, shares", "Office location, size, age"], correct: 0, explanation: "Evaluate fees, applicant quality, and ATS integration." },
    { type: "multiple_choice", section: 4, prompt: "An interview format with recorded responses is:", choices: ["Live", "Asynchronous", "Panel", "Unstructured"], correct: 1, explanation: "Asynchronous: recorded responses; scalable and consistent." },
    { type: "true_false", section: 4, prompt: "In the digital interview process, interviewers should score independently before the debrief.", answer: true, explanation: "Brief → tech check → structured questions → score independently → debrief." },
    { type: "multiple_choice", section: 5, prompt: "According to the lesson, personality measures show:", choices: ["Destiny", "Work-style tendencies, not destiny", "Intelligence", "Integrity only"], correct: 1, explanation: "Personality measures: work-style tendencies, not destiny." },
    { type: "multiple_choice", section: 5, prompt: "\"Are outcomes equitable across groups?\" is the question of:", choices: ["Validity", "Reliability", "Fairness", "Efficiency"], correct: 2, explanation: "Fairness asks whether outcomes are equitable across groups." },
    { type: "multiple_choice", section: 6, prompt: "Which is an ethical risk of social media screening?", choices: ["Portfolio evidence", "Protected-class inference", "Standardized criteria", "Documented decisions"], correct: 1, explanation: "Risks: privacy intrusion, protected-class inference, context collapse, inconsistent judgment." },
    { type: "true_false", section: 6, prompt: "If information about a candidate is publicly visible, it is automatically ethical to use it in hiring.", answer: false, explanation: "Publicly visible does not mean ethically relevant." },
    { type: "multiple_choice", section: 7, prompt: "In the analytics chart, which source brought the most applicants?", choices: ["Network", "Job board", "Referral", "Niche"], correct: 1, explanation: "The job board brought the most applicants (about 140) but relatively few qualified ones." },
    { type: "multiple_choice", section: 7, prompt: "Which is NOT one of the core recruitment metrics listed?", choices: ["Time-to-hire", "Source effectiveness", "Offer acceptance", "Number of office plants"], correct: 3, explanation: "Core metrics: time-to-hire, source effectiveness, candidate quality, offer acceptance." },
    { type: "true_false", section: 7, prompt: "Predictive analytics in recruitment should avoid confusing correlation with causation.", answer: true, explanation: "Forecast without confusing correlation with causation." },
    { type: "identification", section: 8, prompt: "What term describes over-trusting the output of an automated system?", answer: "Automation bias", explanation: "Automation bias is over-trusting automated output." },
    { type: "multiple_choice", section: 8, prompt: "Which is an OPPORTUNITY of AI in recruitment?", choices: ["Opaque decisions", "Proxy discrimination", "Faster response cycles", "Poor candidate recourse"], correct: 2, explanation: "Faster response cycles is an opportunity; the others are risks." },
    { type: "multiple_choice", section: 9, prompt: "Which action helps break the algorithmic bias loop by testing validity, drift, and disparity?", choices: ["Diversify data", "Keep humans accountable", "Audit outcomes", "Hire faster"], correct: 2, explanation: "Audit outcomes: test validity, drift, and disparity." },
    { type: "multiple_choice", section: 10, prompt: "\"Use data only as disclosed\" describes:", choices: ["Data minimization", "Purpose limitation", "Safeguarding", "Enabling rights"], correct: 1, explanation: "Purpose limitation." },
    { type: "true_false", section: 10, prompt: "Applicant data is owned by the employer.", answer: false, explanation: "Applicant data is borrowed, not owned." },
    { type: "multiple_choice", section: 11, prompt: "What is the FIRST step in the data control chain?", choices: ["Secure storage", "Notice and consent", "Audit and delete", "Role-based access"], correct: 1, explanation: "Notice and consent → purpose check → secure storage → role-based access → audit and delete." },
    { type: "multiple_choice", section: 12, prompt: "In externship ethics, disclosing conflicts and avoiding exploitation falls under:", choices: ["Integrity", "Respect", "Independence", "Learning focus"], correct: 2, explanation: "Independence: disclose conflicts and avoid exploitation." },
    { type: "multiple_choice", section: 13, prompt: "Attendance, punctuality, and preparedness are part of which professional habit?", choices: ["Show up", "Protect information", "Work safely", "Communicate early"], correct: 0, explanation: "Show up: attendance, punctuality, preparedness." },
  ],
  flashcards: [
    { front: "Four stages of recruitment technology", back: "Traditional (print ads, paper résumés) → digital (job boards, email) → integrated (ATS, HRIS, analytics) → intelligent (AI-assisted decisions)." },
    { front: "ATS vs. HRIS", back: "ATS manages the funnel (posting, records, filtering, communication, scheduling). HRIS manages the lifecycle (employee data, payroll, benefits, performance, learning, reporting)." },
    { front: "Four types of recruitment platforms", back: "Professional network, general job board, review platform, niche board. Evaluate fees, applicant quality, ATS integration." },
    { front: "Digital interview process", back: "Brief candidate → tech check → structured questions → score independently → debrief." },
    { front: "Social media screening test", back: "Is the information job-relevant, necessary, consistently assessed, and lawfully obtained?" },
    { front: "Core recruitment metrics", back: "Time-to-hire, source effectiveness, candidate quality, offer acceptance." },
    { front: "AI risks in recruitment", back: "Opaque decisions, automation bias, proxy discrimination, poor candidate recourse, overreliance on weak signals." },
    { front: "Breaking the bias loop", back: "Diversify data, keep humans accountable, audit outcomes." },
    { front: "Four data principles", back: "Minimize, limit purpose, safeguard, enable rights (access, correct, delete)." },
    { front: "Data control chain", back: "Notice and consent → purpose check → secure storage → role-based access → audit and delete." },
    { front: "Externship ethics", back: "Integrity, respect, independence, learning focus." },
  ],
};

export default seedModule;
