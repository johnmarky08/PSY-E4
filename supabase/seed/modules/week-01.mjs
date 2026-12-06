// Week 1 — Recruitment and Placement under DOLE (source: "Psy E4 Week 1.pdf", 17 slides)
const seedModule = {
  week: 1,
  slug: "week-01-recruitment-and-placement-dole",
  title: "Week 1: Recruitment and Placement under DOLE",
  subtitle: "Local recruitment procedures, illegal recruitment, selection methods, and applicant protections",
  examPeriod: "prelims",
  difficulty: "beginner",
  authors: ["Dr. Romel De Guia"],
  tags: ["recruitment", "placement", "DOLE", "Philippine labor law", "illegal recruitment", "selection methods", "data privacy", "anti-discrimination"],
  footer: "Psychology Elective 4 (Recruitment and Selection) | Bachelor of Science in Psychology | Dr. Romel De Guia\nFor DOLE resources and references: www.dole.gov.ph | DOLE Hotline: 1349",
  pdf: "Psy E4 Week 1.pdf",
  images: {
    cover: { page: 1 },
    intro: { page: 2, rect: [868, 236, 413, 413] },
    placement: { page: 6, rect: [827, 290, 413, 413] },
    illegal: { page: 7, rect: [124, 265, 413, 413] },
    program: { page: 8, rect: [868, 236, 413, 413] },
    contract: { page: 12, rect: [827, 290, 413, 413] },
    medical: { page: 13, rect: [124, 265, 413, 413] },
    cases: { page: 16, rect: [124, 449, 959, 293] },
  },
  sections: [
    {
      title: "Introduction to Recruitment and Placement",
      body: `
**Recruitment and placement**, as defined by DOLE (the Department of Labor and Employment), refers to any act of canvassing, enlisting, contracting, transporting, or procuring workers for employment locally.

Compliance with DOLE policies ensures fair, legal, and ethical hiring practices that protect both employers and workers.

This lecture focuses on **local employment**: understanding the rules that govern how workers are hired within the Philippines.

![An HR officer reviewing applicant documents beside a job vacancy board](intro "Recruitment and placement connect workers to legitimate local jobs.")

> *Discussion prompt:* Why do you think government policies on recruitment matter for workers and employers alike?
`,
    },
    {
      title: "Key Terminology",
      body: `
These terms are used throughout the course. Learn them well, because DOLE rules are written in this language.

- **Recruitment** is the act of canvassing, enlisting, contracting, transporting, or hiring a person for employment.
- **Placement** refers to the act of matching workers to job vacancies.
- An **agency** is a licensed entity authorized to recruit or place workers.
- A **worker** is an individual engaged to perform services for compensation.
- An **employer** is the person or entity that hires and pays wages to a worker.
- An **applicant** is a person seeking employment or placement.
- **Local hire** is recruitment for employment within the Philippines.
- In **direct hire**, the employer directly recruits without a third-party agency.
- **Agency-based recruitment** is recruitment done through a licensed placement agency.

*Example:* A Laguna factory that posts its own vacancy and interviews walk-in applicants is doing a local, direct hire. If the same factory asks a licensed placement agency to find the workers, the recruitment is agency-based.
`,
    },
    {
      title: "Recruitment Procedures for Industry Workers",
      body: `
Recruiting industry workers follows three main steps.

1. *Job order and vacancy posting:* The employer prepares a **job order** detailing position requirements, qualifications, and number of vacancies, then posts the vacancy through DOLE-accredited channels, job boards, or the **Public Employment Service Office** (PESO).
2. *Application processing and qualifications screening:* Applicants submit required documents (resume, valid IDs, certificates). The employer or agency reviews applications against job qualifications, verifying credentials and eligibility in compliance with DOLE standards.
3. *Interviewing and selection:* Qualified applicants undergo structured interviews and assessments. The employer selects the best candidate based on merit.

*Example:* A factory hiring a machine operator conducts a skills test and panel interview before making a job offer.
`,
    },
    {
      title: "Kasambahay Recruitment",
      body: `
A **kasambahay** is a domestic worker (household helper). Their recruitment has its own requirements and protections.

## Requirements and documentation

- Household employers must secure a valid job order and verify the kasambahay's identity, age (at least 15 years old), and work fitness.
- Required documents include a valid ID, NBI/police clearance, barangay clearance, and medical certificate.
- The employer must also register the kasambahay with PhilHealth, SSS, and Pag-IBIG within 30 days of employment.

## Rights and protections

- Kasambahay are protected under R.A. 10361, the **Batas Kasambahay** (Domestic Workers Act).
- They are entitled to minimum wage, rest days, 13th month pay, and safe living conditions.
- No placement fees shall be charged to the kasambahay; costs are borne by the employer.
- Abuse, exploitation, or failure to register are penalized under DOLE regulations.
`,
    },
    {
      title: "Placement Procedures and Allowed Fees",
      body: `
## Placement steps after recruitment

1. Job matching and referral to employer
2. Submission of required documents
3. Employer evaluation and job offer
4. Contract signing and onboarding
5. Registration with DOLE or the relevant agency

![Two professionals shaking hands across a desk after a job offer](placement "Placement ends with a job offer, a signed contract, and onboarding.")

## Allowed fees and who pays what

- Employers shoulder **placement fees** and agency fees.
- Applicants must NOT be charged excessive fees.
- Prohibited: advance fee collection from workers.

> *Discussion:* What fees might be unfair or illegal?
`,
    },
    {
      title: "Illegal Recruitment",
      body: `
Under DOLE and RA 8042 (the Migrant Workers and Overseas Filipinos Act), **illegal recruitment** occurs when a person or entity engages in recruitment activities WITHOUT the required license or authority from DOLE/POEA.

![Illustration of an applicant being deceived at a recruiter's desk, with a warning sign](illegal "Illegal recruitment preys on applicants who want work quickly.")

## Common illegal practices

- Charging excessive or prohibited placement fees
- Making false promises of employment abroad or locally
- Operating without a valid DOLE license or authority
- Misrepresenting job positions, salaries, or working conditions
- Collecting fees without providing employment

## Consequences for workers

- Financial loss and debt from fraudulent fees
- Unemployment and exploitation
- Psychological and emotional distress

## Consequences for illegal recruiters

- Criminal prosecution and imprisonment
- Heavy fines and penalties
- Permanent blacklisting from the recruitment industry

> *Discussion:* How can workers protect themselves from illegal recruiters?
`,
    },
    {
      title: "The Anti-Illegal Recruitment Program",
      body: `
DOLE's **Anti-Illegal Recruitment Program** actively monitors and prosecutes illegal recruiters nationwide.

- Reporting mechanisms include the **DOLE hotline 1349**, the POEA hotline, and local DOLE field offices where victims can file complaints.
- Licensed agencies and recruiters are required to display their licenses, issue official receipts, and never charge excessive fees.

![A DOLE officer briefing an audience during an anti-illegal recruitment seminar](program "Victims can report illegal recruiters through hotline 1349 or a DOLE field office.")

*Case study:* In 2022, DOLE-POEA successfully shut down an unlicensed recruitment agency in Metro Manila that defrauded over 50 applicants. The perpetrators faced imprisonment and heavy fines under RA 8042 as amended by RA 10022.
`,
    },
    {
      title: "Offenses and Penalties",
      body: `
## Serious offenses

- False promises of employment or misrepresentation of job terms
- Charging illegal placement fees beyond allowed amounts
- Operating without a license or authority from DOLE
- Deploying workers to non-existent jobs
- Withholding or destroying worker documents
- Substituting or altering employment contracts without worker consent

## Less serious offenses

- Failure to submit required reports or maintain proper records
- Minor procedural violations in documentation

## Penalties

- *Serious offenses:* imprisonment of 6 years and 1 day to 12 years, plus fines up to ₱500,000, and permanent license cancellation.
- *Less serious offenses:* fines of ₱50,000 to ₱200,000 and suspension or revocation of license.
`,
    },
    {
      title: "Direct Hire Recruitment",
      body: `
Direct hire differs from agency-based recruitment because the employer directly sources, screens, and hires applicants without a third-party agency.

- *Employer responsibilities* include posting vacancies, conducting interviews, verifying documents, and ensuring compliance with DOLE regulations.
- *Applicant rights:* applicants have the right to fair treatment, transparent job offers, and written employment contracts.

## Pros and cons of direct hire

- *Pros:* lower costs (no agency fees), a direct employer-employee relationship, faster onboarding, and greater control over selection.
- *Cons:* more administrative burden on the employer, limited recruitment reach, and full legal compliance responsibility.

*Example:* A retail store owner directly posts a job opening, screens applicants, and hires a sales associate following DOLE guidelines.
`,
    },
    {
      title: "Selection Methods",
      body: `
## Interviews

Interviews are the most common selection tool.

- A **structured interview** uses a fixed set of job-related questions asked to all candidates equally, ensuring fairness and consistency.
- An **unstructured interview** is more conversational, allowing flexibility to explore candidate backgrounds in depth.

## Written tests and assessments

Written tests and assessments measure a candidate's knowledge, skills, aptitude, and personality. These may include cognitive ability tests, technical exams, or **psychometric assessments** aligned with the job requirements and organizational culture.

## Background and reference checks

**Background checks** and reference checks verify the accuracy of information provided by applicants. Employers confirm employment history, educational credentials, and character references to ensure candidates meet standards and have no disqualifying records.
`,
    },
    {
      title: "Pre-employment Documents",
      body: `
## Valid IDs, certificates, and clearances

Applicants must present government-issued IDs, NBI or police clearance, barangay clearance, educational certificates, and relevant training credentials. Employers must verify the authenticity of all submitted documents before finalizing employment.

![A new hire reviewing an employment contract on a tablet](contract "A written contract must be signed before deployment.")

## Employment contracts and agreements

A written **employment contract** must be signed prior to deployment, clearly stating job title, salary, benefits, and terms. Falsifying documents is a serious offense with legal consequences for both applicant and employer.
`,
    },
    {
      title: "Medical and Drug Testing",
      body: `
*Legal basis:* Employers may require medical exams and drug tests under DOLE rules and RA 9165 (the **Comprehensive Dangerous Drugs Act**).

![Illustration of a doctor examining an applicant during a pre-employment medical](medical "Pre-employment medical and drug tests must be job-related and confidential.")

## Typical required tests

- Physical/medical examination
- Drug test (urinalysis)
- Chest X-ray and CBC
- Psychological screening (select roles)

## Privacy and ethics

- Results are confidential.
- Testing must be job-related and necessary.
- No discrimination based on results alone.
- Applicants must give **informed consent**.

*Example:* A factory requiring drug tests for safety-sensitive positions is justified; however, results cannot be shared without consent.
`,
    },
    {
      title: "Anti-Discrimination Rules in Recruitment",
      body: `
Prohibited grounds for discrimination include gender, age, disability, religion, ethnicity, and civil status. Philippine law (for example, RA 10911 and RA 7277) protects applicants from biased hiring decisions. Employers must evaluate candidates based solely on qualifications and job requirements, not personal characteristics unrelated to the role.

**Fair and inclusive recruitment** means posting job ads with neutral language, using structured interviews with consistent criteria, and ensuring equal opportunity for all applicants.

*Example:* Requiring a specific age range for a desk job is discriminatory; requiring relevant experience is not.

> *Discussion:* Share an example of bias or fairness you have observed in hiring.
`,
    },
    {
      title: "Data Privacy in Recruitment",
      body: `
- *Data privacy laws:* The **Data Privacy Act of 2012** (RA 10173) governs how applicant data is collected, stored, and used by employers and recruitment agencies.
- *What data can be collected:* only information necessary for evaluating qualifications, such as name, contact details, work history, educational background, and relevant certifications.
- *How data must be protected:* employers must use secure systems, limit access to authorized personnel, and dispose of records properly after the hiring process.
- *Rights of applicants:* applicants have the right to access their data, request corrections, and withdraw consent. They may also file complaints with the **National Privacy Commission** (NPC).
- *Practical tips for recruiters:* obtain written consent before collecting data, avoid asking for unnecessary personal information, and never share applicant data with third parties without consent.

> *Discussion:* What types of personal information should employers NOT require from applicants, and why?
`,
    },
    {
      title: "Practical Examples and Discussion Activities",
      body: `
*Group activity:* Analyze each scenario and discuss with your team.

![Illustrations of the three case scenarios: a recruitment meeting, a contract signing, and a group of applicants](cases "Case scenarios for group discussion.")

1. *Case 1:* A recruiter promises overseas work for a fee of ₱50,000 but has no POEA license. What violations occurred? What should the applicant do?
2. *Case 2:* A kasambahay applicant is asked to sign a contract without reading it. What rights are being violated?
3. *Case 3:* An employer refuses to hire a qualified applicant due to age. Is this legal? What law applies?

> *Discussion:* Share a personal or hypothetical experience involving recruitment. Was it fair and legal?

## Guide answers

- *Case 1:* This is illegal recruitment: recruiting without a license or authority, with a prohibited fee and possibly a false promise of work. The applicant should not pay, keep any evidence, and report the recruiter to DOLE (hotline 1349), the DMW/POEA, or the nearest DOLE field office.
- *Case 2:* The kasambahay's right to a clear, written contract under the Batas Kasambahay (RA 10361) is being violated. The contract terms must be explained and understood before signing.
- *Case 3:* No. Refusing a qualified applicant because of age violates RA 10911 (the Anti-Age Discrimination in Employment Act), unless age is a genuine occupational qualification.

## Closing

For DOLE resources and references, visit www.dole.gov.ph or call the DOLE Hotline 1349.
`,
    },
  ],
  glossary: [
    { term: "Recruitment and placement", section: 1, definition: "As defined by DOLE, any act of canvassing, enlisting, contracting, transporting, or procuring workers for employment locally." },
    { term: "Recruitment", section: 2, definition: "The act of canvassing, enlisting, contracting, transporting, or hiring a person for employment." },
    { term: "Placement", section: 2, definition: "The act of matching workers to job vacancies." },
    { term: "agency", section: 2, definition: "A licensed entity authorized to recruit or place workers." },
    { term: "employer", section: 2, definition: "The person or entity that hires and pays wages to a worker." },
    { term: "applicant", section: 2, definition: "A person seeking employment or placement." },
    { term: "worker", section: 2, definition: "An individual engaged to perform services for compensation." },
    { term: "Local hire", section: 2, definition: "Recruitment for employment within the Philippines." },
    { term: "direct hire", section: 2, definition: "Recruitment in which the employer directly recruits without a third-party agency." },
    { term: "Agency-based recruitment", section: 2, definition: "Recruitment done through a licensed placement agency." },
    { term: "job order", section: 3, definition: "A document prepared by the employer detailing position requirements, qualifications, and the number of vacancies." },
    { term: "Public Employment Service Office", section: 3, definition: "PESO: a government office through which employers can post vacancies and job seekers can find local employment." },
    { term: "kasambahay", section: 4, definition: "A domestic worker (household helper), protected under R.A. 10361; must be at least 15 years old." },
    { term: "Batas Kasambahay", section: 4, definition: "R.A. 10361 (Domestic Workers Act): entitles kasambahay to minimum wage, rest days, 13th month pay, and safe living conditions, and bars charging them placement fees." },
    { term: "illegal recruitment", section: 6, definition: "Under DOLE and RA 8042, recruitment activities carried out WITHOUT the required license or authority from DOLE/POEA." },
    { term: "Anti-Illegal Recruitment Program", section: 7, definition: "DOLE's program that monitors and prosecutes illegal recruiters nationwide, with reporting through hotline 1349, the POEA hotline, and DOLE field offices." },
    { term: "structured interview", section: 10, definition: "An interview using a fixed set of job-related questions asked to all candidates equally, ensuring fairness and consistency." },
    { term: "unstructured interview", section: 10, definition: "A conversational interview that allows flexibility to explore candidate backgrounds in depth." },
    { term: "employment contract", section: 11, definition: "A written agreement signed before deployment stating the job title, salary, benefits, and terms of employment." },
    { term: "Comprehensive Dangerous Drugs Act", section: 12, definition: "RA 9165: the legal basis, together with DOLE rules, for employers to require drug tests." },
    { term: "Data Privacy Act of 2012", section: 14, definition: "RA 10173: governs how applicant data is collected, stored, and used by employers and recruitment agencies." },
    { term: "National Privacy Commission", section: 14, definition: "The NPC: the government body where applicants may file complaints about the misuse of their personal data." },
  ],
  questions: [
    { type: "multiple_choice", section: 1, prompt: "As defined by DOLE, recruitment and placement refers to which of the following?", choices: ["Any act of canvassing, enlisting, contracting, transporting, or procuring workers for employment locally", "Only the act of interviewing and testing job applicants", "The process of paying wages and benefits to workers", "Training employees after they have been hired"], correct: 0, explanation: "DOLE defines recruitment and placement as any act of canvassing, enlisting, contracting, transporting, or procuring workers for local employment." },
    { type: "identification", section: 2, prompt: "What term refers to the act of matching workers to job vacancies?", answer: "Placement", explanation: "Placement is the act of matching workers to job vacancies." },
    { type: "multiple_choice", section: 2, prompt: "A retail store posts its own vacancy and hires a cashier without using any third party. This is an example of:", choices: ["Agency-based recruitment", "Direct hire", "Illegal recruitment", "Overseas deployment"], correct: 1, explanation: "In direct hire, the employer recruits without a third-party agency." },
    { type: "true_false", section: 2, prompt: "Local hire refers to recruitment for employment outside the Philippines.", answer: false, explanation: "Local hire is recruitment for employment within the Philippines." },
    { type: "multiple_choice", section: 3, prompt: "What is the FIRST step in the recruitment procedure for industry workers?", choices: ["Interviewing and selection", "Contract signing", "Job order and vacancy posting", "Registration with PhilHealth"], correct: 2, explanation: "The employer first prepares a job order and posts the vacancy through DOLE-accredited channels, job boards, or PESO." },
    { type: "identification", section: 3, prompt: "Give the full name of the government office abbreviated PESO, where vacancies may be posted.", answer: "Public Employment Service Office", accepted: ["PESO"], explanation: "PESO stands for Public Employment Service Office." },
    { type: "multiple_choice", section: 4, prompt: "What is the minimum age of a kasambahay?", choices: ["15 years old", "16 years old", "18 years old", "21 years old"], correct: 0, explanation: "Household employers must verify that the kasambahay is at least 15 years old." },
    { type: "multiple_choice", section: 4, prompt: "Within how many days of employment must the employer register the kasambahay with PhilHealth, SSS, and Pag-IBIG?", choices: ["7 days", "15 days", "30 days", "60 days"], correct: 2, explanation: "Registration must happen within 30 days of employment." },
    { type: "true_false", section: 4, prompt: "Under the Batas Kasambahay, the kasambahay pays the placement fee.", answer: false, explanation: "No placement fees shall be charged to the kasambahay; costs are borne by the employer." },
    { type: "identification", section: 4, prompt: "What Republic Act is known as the Batas Kasambahay?", answer: "RA 10361", accepted: ["R.A. 10361", "Republic Act 10361", "10361", "Republic Act No. 10361"], explanation: "R.A. 10361 is the Batas Kasambahay (Domestic Workers Act)." },
    { type: "true_false", section: 5, prompt: "Collecting fees from workers in advance is prohibited.", answer: true, explanation: "Advance fee collection from workers is prohibited; employers shoulder placement and agency fees." },
    { type: "multiple_choice", section: 6, prompt: "Under DOLE and RA 8042, what makes recruitment illegal?", choices: ["Recruiting during weekends", "Recruiting without the required license or authority from DOLE/POEA", "Recruiting through online job boards", "Recruiting fresh graduates"], correct: 1, explanation: "Illegal recruitment is recruitment activity without the required license or authority from DOLE/POEA." },
    { type: "multiple_choice", section: 6, prompt: "Which of the following is NOT listed as a consequence for illegal recruiters?", choices: ["Criminal prosecution and imprisonment", "Heavy fines and penalties", "Permanent blacklisting from the recruitment industry", "A government subsidy for retraining"], correct: 3, explanation: "Illegal recruiters face prosecution, fines, and permanent blacklisting." },
    { type: "identification", section: 7, prompt: "What is the DOLE hotline number for reporting illegal recruiters?", answer: "1349", explanation: "Victims can report through DOLE hotline 1349." },
    { type: "multiple_choice", section: 8, prompt: "What is the imprisonment range for serious recruitment offenses?", choices: ["1 month to 1 year", "2 years to 4 years", "6 years and 1 day to 12 years", "Life imprisonment"], correct: 2, explanation: "Serious offenses carry imprisonment of 6 years and 1 day to 12 years, fines up to ₱500,000, and permanent license cancellation." },
    { type: "true_false", section: 8, prompt: "Failure to submit required reports is classified as a less serious offense.", answer: true, explanation: "Failure to submit reports or keep proper records is a less serious offense, fined ₱50,000 to ₱200,000." },
    { type: "multiple_choice", section: 9, prompt: "Which is a disadvantage (con) of direct hire recruitment?", choices: ["Lower costs", "Faster onboarding", "Full legal compliance responsibility rests on the employer", "Greater control over selection"], correct: 2, explanation: "Cons of direct hire include administrative burden, limited reach, and full legal compliance responsibility." },
    { type: "multiple_choice", section: 10, prompt: "An interview where every candidate is asked the same fixed set of job-related questions is a:", choices: ["Structured interview", "Unstructured interview", "Stress interview", "Exit interview"], correct: 0, explanation: "Structured interviews use a fixed set of job-related questions for fairness and consistency." },
    { type: "true_false", section: 11, prompt: "A written employment contract may be signed after the worker is already deployed.", answer: false, explanation: "The contract must be signed prior to deployment." },
    { type: "identification", section: 12, prompt: "What Republic Act, the Comprehensive Dangerous Drugs Act, allows employers to require drug tests?", answer: "RA 9165", accepted: ["R.A. 9165", "Republic Act 9165", "9165"], explanation: "RA 9165 is the Comprehensive Dangerous Drugs Act." },
    { type: "true_false", section: 12, prompt: "Pre-employment drug test results may be shared freely with other companies.", answer: false, explanation: "Results are confidential and cannot be shared without consent." },
    { type: "multiple_choice", section: 13, prompt: "Which job requirement is discriminatory?", choices: ["Two years of relevant experience", "A specific age range for a desk job", "Proficiency in spreadsheet software", "A valid NBI clearance"], correct: 1, explanation: "Requiring a specific age range for a desk job is discriminatory; requiring relevant experience is not." },
    { type: "identification", section: 14, prompt: "What Republic Act is the Data Privacy Act of 2012?", answer: "RA 10173", accepted: ["R.A. 10173", "Republic Act 10173", "10173"], explanation: "The Data Privacy Act of 2012 is RA 10173." },
    { type: "multiple_choice", section: 14, prompt: "Where may applicants file complaints about misuse of their personal data?", choices: ["National Privacy Commission", "Bureau of Internal Revenue", "Professional Regulation Commission", "Commission on Elections"], correct: 0, explanation: "Applicants may file complaints with the National Privacy Commission (NPC)." },
    { type: "multiple_choice", section: 15, prompt: "A recruiter with no POEA license promises overseas work for ₱50,000. What is this?", choices: ["Legal agency-based recruitment", "Direct hire", "Illegal recruitment", "Placement"], correct: 2, explanation: "Recruiting without a license and collecting a prohibited fee is illegal recruitment." },
  ],
  flashcards: [
    { front: "Three routes of local recruitment", back: "Local hire, direct hire, and agency-based recruitment." },
    { front: "Three steps of recruitment for industry workers", back: "1) Job order and vacancy posting; 2) application processing and qualifications screening; 3) interviewing and selection." },
    { front: "Five placement steps after recruitment", back: "Job matching and referral; submission of documents; employer evaluation and job offer; contract signing and onboarding; registration with DOLE or the relevant agency." },
    { front: "Kasambahay required documents", back: "Valid ID, NBI/police clearance, barangay clearance, and medical certificate. Register with PhilHealth, SSS, and Pag-IBIG within 30 days." },
    { front: "Kasambahay entitlements (RA 10361)", back: "Minimum wage, rest days, 13th month pay, safe living conditions, and no placement fees charged to them." },
    { front: "Penalties for serious recruitment offenses", back: "Imprisonment of 6 years and 1 day to 12 years, fines up to ₱500,000, and permanent license cancellation." },
    { front: "Penalties for less serious recruitment offenses", back: "Fines of ₱50,000 to ₱200,000 and suspension or revocation of license." },
    { front: "Three common selection methods", back: "Interviews (structured or unstructured), written tests and assessments, and background and reference checks." },
    { front: "Typical pre-employment medical tests", back: "Physical/medical exam, drug test (urinalysis), chest X-ray and CBC, and psychological screening for select roles." },
    { front: "Applicant rights under the Data Privacy Act", back: "Access their data, request corrections, withdraw consent, and file complaints with the National Privacy Commission." },
  ],
};

export default seedModule;
