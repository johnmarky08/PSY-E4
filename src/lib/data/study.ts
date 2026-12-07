import "server-only";

import { notFound } from "next/navigation";
import { getPageViewer, type ViewerContext } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeTerm } from "@/lib/content/normalize";
import type { DocNode } from "@/lib/content/schema";
import {
  getLabels,
  getReaderModule,
  listLibraryModules,
  searchContent,
  type LibraryFilters,
  type LibraryModule,
  type ReaderModule,
  type SearchHit,
} from "@/lib/data/modules";
import { IS_PRODUCTION, IS_SUPABASE_CONFIGURED } from "@/lib/env";
import type { DifficultyLevel, ExamPeriod } from "@/types/db";
import type { UploadedOriginalFormat } from "@/lib/content/original-format";

export type StudyLibraryItem = LibraryModule & {
  sectionCount: number;
};

export type ReaderKeyTerm = {
  id: string;
  section_id: string;
  term: string;
  normalized: string;
  definition: string | null;
  sentence: string | null;
};

export type EnrichedReaderModule = ReaderModule & {
  keyTerms: ReaderKeyTerm[];
  /** Short-lived signed URLs are provided only for an authenticated viewer allowed by module RLS. */
  originalFileUrl?: string | null;
  originalProjectionUrl?: string | null;
  /** Local-only preview import; production originals are served from private Storage. */
  originalFormat?: UploadedOriginalFormat | null;
};

export type SearchModuleGroup = {
  slug: string;
  title: string;
  hits: SearchHit[];
};

export type StudyLibraryPayload = {
  isPreviewMode: boolean;
  modules: StudyLibraryItem[];
  categories: { id: string; name: string; slug: string; position: number }[];
  subjects: {
    id: string;
    category_id: string;
    name: string;
    slug: string;
    position: number;
  }[];
  tags: { id: string; name: string; slug: string }[];
  searchGroups: SearchModuleGroup[];
};

export type SearchPagePayload = {
  isPreviewMode: boolean;
  query: string;
  matchingModules: StudyLibraryItem[];
  searchGroups: SearchModuleGroup[];
  suggestedTerms: string[];
};

type PreviewModuleSeed = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  year_levels: number[];
  exam_periods: ExamPeriod[];
  published_at: string;
  category: { id: string; name: string; slug: string; position: number };
  subject: { id: string; name: string; slug: string; position: number };
  tags: { id: string; name: string; slug: string }[];
  authors: string[];
  percent: number;
  last_section_id: string | null;
  sections: {
    id: string;
    title: string;
    paragraphs: { parts: { text: string; bold?: boolean }[] }[];
    terms: { term: string; definition: string; sentence: string }[];
  }[];
};

function buildSectionDoc(
  sectionId: string,
  title: string,
  paragraphs: { parts: { text: string; bold?: boolean }[] }[],
): DocNode {
  return {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1, sectionId },
        content: [{ type: "text", text: title }],
      },
      ...paragraphs.map((p) => ({
        type: "paragraph" as const,
        content: p.parts.map((part) =>
          part.bold
            ? {
                type: "text" as const,
                text: part.text,
                marks: [{ type: "bold" as const }],
              }
            : { type: "text" as const, text: part.text },
        ),
      })),
    ],
  };
}

const PREVIEW_CATALOG: PreviewModuleSeed[] = [
  {
    id: "00000000-0000-4000-8000-000000001040",
    slug: "theories-of-personality",
    title: "Theories of Personality",
    subtitle: "Freud, Jung and the humanists",
    difficulty: "intermediate",
    year_levels: [1, 2],
    exam_periods: ["prelims", "midterms"],
    published_at: "2026-12-02T08:00:00.000Z",
    category: {
      id: "cat-personality",
      name: "Personality Psychology",
      slug: "personality-psychology",
      position: 1,
    },
    subject: {
      id: "sub-personality",
      name: "Personality Psychology",
      slug: "personality",
      position: 1,
    },
    tags: [
      { id: "tag-freud", name: "Freud", slug: "freud" },
      { id: "tag-unconscious", name: "Unconscious", slug: "unconscious" },
    ],
    authors: ["PSY E4 Curriculum Team"],
    percent: 50,
    last_section_id: "00000000-0000-4000-8000-000000001041",
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001041",
        title: "Freud's structure of personality",
        paragraphs: [
          {
            parts: [
              { text: "The " },
              { text: "id", bold: true },
              {
                text: " is the part of personality that seeks immediate pleasure. It follows the pleasure principle and does not pause to consider consequences.",
              },
            ],
          },
          {
            parts: [
              { text: "The " },
              { text: "ego", bold: true },
              {
                text: " mediates between the id, reality and the demands of the superego. The ",
              },
              { text: "superego", bold: true },
              {
                text: " represents internalized ideals and standards of right and wrong.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "id",
            definition:
              "Unconscious psychic reservoir operating on the pleasure principle to seek immediate gratification.",
            sentence:
              "The id is the part of personality that seeks immediate pleasure.",
          },
          {
            term: "ego",
            definition:
              "Conscious executive component operating on the reality principle to mediate between the id and superego.",
            sentence:
              "The ego mediates between the id, reality and the demands of the superego.",
          },
          {
            term: "superego",
            definition:
              "Internalized moral standards and ideals acquired from parents and society.",
            sentence:
              "The superego represents internalized ideals and standards of right and wrong.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001042",
        title: "Other perspectives",
        paragraphs: [
          {
            parts: [
              { text: "Defense mechanisms", bold: true },
              {
                text: " are unconscious strategies that help a person manage anxiety. For example, someone might rationalize an uncomfortable decision.",
              },
            ],
          },
          {
            parts: [
              { text: "Carl Jung proposed a " },
              { text: "collective unconscious", bold: true },
              {
                text: " containing inherited patterns shared across humanity. Humanistic psychologists instead emphasized ",
              },
              { text: "self-actualization", bold: true },
              { text: ", the drive to develop one's potential." },
            ],
          },
        ],
        terms: [
          {
            term: "Defense mechanisms",
            definition:
              "Unconscious ego strategies that reduce anxiety by distorting reality.",
            sentence:
              "Defense mechanisms are unconscious strategies that help a person manage anxiety.",
          },
          {
            term: "collective unconscious",
            definition:
              "Carl Jung's concept of a shared, inherited reservoir of memory traces and archetypes from human history.",
            sentence:
              "Carl Jung proposed a collective unconscious containing inherited patterns shared across humanity.",
          },
          {
            term: "self-actualization",
            definition:
              "Innate humanistic motivation to realize one's full psychological potential.",
            sentence:
              "Humanistic psychologists instead emphasized self-actualization, the drive to develop one's potential.",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000001000",
    slug: "intro-to-conditioning",
    title: "Introduction to Conditioning",
    subtitle: "Classical and operant learning",
    difficulty: "beginner",
    year_levels: [1, 2],
    exam_periods: ["prelims"],
    published_at: "2026-11-20T08:00:00.000Z",
    category: {
      id: "00000000-0000-4000-8000-000000000001",
      name: "General Psychology",
      slug: "general-psychology",
      position: 2,
    },
    subject: {
      id: "00000000-0000-4000-8000-000000000101",
      name: "Learning Psychology",
      slug: "learning",
      position: 1,
    },
    tags: [
      {
        id: "00000000-0000-4000-8000-000000000201",
        name: "Behaviorism",
        slug: "behaviorism",
      },
      {
        id: "00000000-0000-4000-8000-000000000202",
        name: "Conditioning",
        slug: "conditioning",
      },
    ],
    authors: ["PSY E4 Team"],
    percent: 65,
    last_section_id: "00000000-0000-4000-8000-000000001002",
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001001",
        title: "Classical Conditioning",
        paragraphs: [
          {
            parts: [
              { text: "Classical conditioning", bold: true },
              {
                text: " is a type of learning in which a neutral stimulus comes to trigger a response after being paired with a stimulus that naturally brings about that response. Ivan Pavlov first described it while studying digestion in dogs.",
              },
            ],
          },
          {
            parts: [
              { text: "Before conditioning, food is an " },
              { text: "unconditioned stimulus", bold: true },
              {
                text: " that produces salivation without any learning. After repeated pairings, the bell becomes a ",
              },
              { text: "conditioned stimulus", bold: true },
              { text: " that triggers salivation on its own." },
            ],
          },
          {
            parts: [
              {
                text: "When the bell is presented repeatedly without food, the response gradually weakens, a process called ",
              },
              { text: "extinction", bold: true },
              { text: "." },
            ],
          },
        ],
        terms: [
          {
            term: "Classical conditioning",
            definition:
              "Associative learning in which a neutral stimulus acquires the capacity to evoke a response originally evoked by another stimulus.",
            sentence:
              "Classical conditioning is a type of learning in which a neutral stimulus comes to trigger a response.",
          },
          {
            term: "unconditioned stimulus",
            definition:
              "A stimulus that naturally and automatically triggers an unlearned physiological reflex.",
            sentence:
              "Before conditioning, food is an unconditioned stimulus that produces salivation without any learning.",
          },
          {
            term: "conditioned stimulus",
            definition:
              "Previously neutral stimulus that, after association with an unconditioned stimulus, triggers a conditioned response.",
            sentence:
              "After repeated pairings, the bell becomes a conditioned stimulus that triggers salivation on its own.",
          },
          {
            term: "extinction",
            definition:
              "Diminishing of a conditioned response when the unconditioned stimulus no longer follows the conditioned stimulus.",
            sentence:
              "When the bell is presented repeatedly without food, the response gradually weakens, a process called extinction.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001002",
        title: "Operant Conditioning",
        paragraphs: [
          {
            parts: [
              { text: "Operant conditioning", bold: true },
              {
                text: " is learning in which behavior is shaped by its consequences. B. F. Skinner studied it using animals in controlled operant chambers.",
              },
            ],
          },
          {
            parts: [
              {
                text: "Adding a pleasant stimulus to increase a behavior is ",
              },
              { text: "positive reinforcement", bold: true },
              {
                text: ", while removing an unpleasant stimulus to increase a behavior is ",
              },
              { text: "negative reinforcement", bold: true },
              { text: "." },
            ],
          },
          {
            parts: [
              {
                text: "Any consequence that decreases the likelihood of a behavior is called ",
              },
              { text: "punishment", bold: true },
              { text: "." },
            ],
          },
        ],
        terms: [
          {
            term: "Operant conditioning",
            definition:
              "Type of associative learning in which voluntary behavior is strengthened if followed by a reinforcer or diminished if followed by a punisher.",
            sentence:
              "Operant conditioning is learning in which behavior is shaped by its consequences.",
          },
          {
            term: "positive reinforcement",
            definition:
              "Increasing behaviors by presenting positive reinforcers such as rewards after a response.",
            sentence:
              "Adding a pleasant stimulus to increase a behavior is positive reinforcement.",
          },
          {
            term: "negative reinforcement",
            definition:
              "Increasing behaviors by stopping or reducing an aversive stimulus when the response occurs.",
            sentence:
              "Removing an unpleasant stimulus to increase a behavior is negative reinforcement.",
          },
          {
            term: "punishment",
            definition:
              "An event that tends to decrease the behavior that it follows.",
            sentence:
              "Any consequence that decreases the likelihood of a behavior is called punishment.",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000001010",
    slug: "recruitment-and-selection",
    title: "Recruitment & Selection",
    subtitle: "Psychology Elective 4: Talent assessment & placement",
    difficulty: "intermediate",
    year_levels: [3, 4],
    exam_periods: ["midterms"],
    published_at: "2026-11-28T08:00:00.000Z",
    category: {
      id: "cat-io",
      name: "Industrial-Organizational",
      slug: "industrial-organizational",
      position: 3,
    },
    subject: {
      id: "00000000-0000-4000-8000-000000000105",
      name: "Industrial-Organizational Psychology",
      slug: "io-psychology",
      position: 2,
    },
    tags: [
      { id: "tag-hr", name: "HR Selection", slug: "hr-selection" },
      { id: "tag-placement", name: "Placement", slug: "placement" },
    ],
    authors: ["Dept. of Psychology I-O Faculty"],
    percent: 40,
    last_section_id: "00000000-0000-4000-8000-000000001011",
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001011",
        title: "Job Analysis & Competency Modeling",
        paragraphs: [
          {
            parts: [
              { text: "Job analysis", bold: true },
              {
                text: " systematically identifies the tasks, duties, and responsibilities required for a role, along with the knowledge, skills, abilities, and other characteristics needed to perform effectively.",
              },
            ],
          },
          {
            parts: [
              { text: "A clear " },
              { text: "job specification", bold: true },
              {
                text: " outlines the human qualifications required, ensuring every selection instrument measures job-relevant criteria.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "Job analysis",
            definition:
              "Systematic procedure for determining the duties of positions and the characteristics of people to hire for them.",
            sentence:
              "Job analysis systematically identifies the tasks, duties, and responsibilities required for a role.",
          },
          {
            term: "job specification",
            definition:
              "Summary of the human knowledge, skills, and abilities needed to perform a job.",
            sentence:
              "A clear job specification outlines the human qualifications required.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001012",
        title: "Structured Selection & Predictive Validity",
        paragraphs: [
          {
            parts: [
              { text: "Structured interviews", bold: true },
              {
                text: " ask all candidates the same job-related questions and evaluate responses with standardized rating anchors, substantially improving ",
              },
              { text: "predictive validity", bold: true },
              { text: " over unstructured conversations." },
            ],
          },
        ],
        terms: [
          {
            term: "Structured interviews",
            definition:
              "Selection interviews using standardized questions and behaviorally anchored scoring rubrics.",
            sentence:
              "Structured interviews ask all candidates the same job-related questions.",
          },
          {
            term: "predictive validity",
            definition:
              "Extent to which a score on a selection test predicts future job performance.",
            sentence:
              "Standardized rating anchors substantially improve predictive validity.",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000001050",
    slug: "biological-bases-of-behavior",
    title: "Biological Bases of Behavior",
    subtitle: "How the brain and nervous system support everyday life",
    difficulty: "intermediate",
    year_levels: [1, 2],
    exam_periods: ["prelims"],
    published_at: "2026-11-26T08:00:00.000Z",
    category: {
      id: "cat-bio",
      name: "Biopsychology",
      slug: "biopsychology",
      position: 4,
    },
    subject: {
      id: "sub-bio",
      name: "Biopsychology",
      slug: "physiological-psychology",
      position: 1,
    },
    tags: [
      { id: "tag-brain", name: "Brain", slug: "brain" },
      { id: "tag-neurons", name: "Neurons", slug: "neurons" },
    ],
    authors: ["PSY E4 Neuroscience Unit"],
    percent: 0,
    last_section_id: null,
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001051",
        title: "Neural Communication & Synapses",
        paragraphs: [
          {
            parts: [
              { text: "Neurons transmit electrical impulses known as an " },
              { text: "action potential", bold: true },
              {
                text: " down the axon. Across the microscopic synaptic gap, chemical messengers called ",
              },
              { text: "neurotransmitters", bold: true },
              { text: " bind to receptor sites on neighboring dendrites." },
            ],
          },
        ],
        terms: [
          {
            term: "action potential",
            definition:
              "Brief all-or-none electrical charge that travels down a neuron's axon.",
            sentence:
              "Neurons transmit electrical impulses known as an action potential down the axon.",
          },
          {
            term: "neurotransmitters",
            definition:
              "Chemical messengers that cross the synaptic gaps between neurons.",
            sentence:
              "Chemical messengers called neurotransmitters bind to receptor sites.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001052",
        title: "Divisions of the Nervous System",
        paragraphs: [
          {
            parts: [
              { text: "The " },
              { text: "central nervous system", bold: true },
              {
                text: " comprises the brain and spinal cord, while the ",
              },
              { text: "autonomic nervous system", bold: true },
              {
                text: " regulates involuntary arousal and recovery through its sympathetic and parasympathetic branches.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "central nervous system",
            definition:
              "The brain and spinal cord acting as the body's primary neural decision-maker.",
            sentence:
              "The central nervous system comprises the brain and spinal cord.",
          },
          {
            term: "autonomic nervous system",
            definition:
              "Part of the peripheral nervous system that controls glands and muscles of internal organs.",
            sentence:
              "The autonomic nervous system regulates involuntary arousal and recovery.",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000001020",
    slug: "cognitive-memory-systems",
    title: "Memory & Cognition",
    subtitle: "How information is stored, used and sometimes lost",
    difficulty: "intermediate",
    year_levels: [2, 3],
    exam_periods: ["midterms", "finals"],
    published_at: "2026-11-25T08:00:00.000Z",
    category: {
      id: "cat-cog",
      name: "Cognitive Psychology",
      slug: "cognitive-psychology",
      position: 5,
    },
    subject: {
      id: "00000000-0000-4000-8000-000000000102",
      name: "Cognitive Psychology",
      slug: "memory",
      position: 2,
    },
    tags: [
      { id: "tag-memory", name: "Memory", slug: "memory" },
      { id: "tag-cognition", name: "Cognition", slug: "cognition" },
    ],
    authors: ["PSY E4 Cognitive Lab"],
    percent: 25,
    last_section_id: null,
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001021",
        title: "Encoding & Working Memory",
        paragraphs: [
          {
            parts: [
              { text: "Working memory", bold: true },
              {
                text: " actively holds and manipulates a small amount of information during reasoning and comprehension. Meaningful ",
              },
              { text: "elaborative rehearsal", bold: true },
              {
                text: " links new concepts to existing knowledge networks for durable storage.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "Working memory",
            definition:
              "Active, conscious processing system that temporarily holds and manipulates auditory and visual-spatial information.",
            sentence:
              "Working memory actively holds and manipulates a small amount of information.",
          },
          {
            term: "elaborative rehearsal",
            definition:
              "Encoding strategy that connects new material to meaningful existing memories.",
            sentence:
              "Meaningful elaborative rehearsal links new concepts to existing knowledge networks.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001022",
        title: "Retrieval Cues & Forgetting",
        paragraphs: [
          {
            parts: [
              { text: "Long-term retrieval improves when context cues match encoding conditions, whereas " },
              { text: "proactive interference", bold: true },
              {
                text: " occurs when older memories disrupt the recall of newly learned material.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "proactive interference",
            definition:
              "Disruptive effect of prior learning on the recall of new information.",
            sentence:
              "Proactive interference occurs when older memories disrupt the recall of newly learned material.",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000001030",
    slug: "lifespan-attachment-theories",
    title: "Developmental Psychology",
    subtitle: "Change from infancy through adulthood",
    difficulty: "advanced",
    year_levels: [2, 3, 4],
    exam_periods: ["finals"],
    published_at: "2026-12-01T08:00:00.000Z",
    category: {
      id: "00000000-0000-4000-8000-000000000002",
      name: "Developmental Psychology",
      slug: "developmental-psychology",
      position: 6,
    },
    subject: {
      id: "00000000-0000-4000-8000-000000000103",
      name: "Developmental Psychology",
      slug: "lifespan-development",
      position: 1,
    },
    tags: [
      { id: "tag-lifespan", name: "Lifespan", slug: "lifespan" },
      { id: "tag-attachment", name: "Attachment", slug: "attachment" },
    ],
    authors: ["PSY E4 Developmental Faculty"],
    percent: 100,
    last_section_id: null,
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001031",
        title: "Attachment Styles in Early Childhood",
        paragraphs: [
          {
            parts: [
              { text: "Mary Ainsworth's Strange Situation identified " },
              { text: "secure attachment", bold: true },
              {
                text: ", in which infants use a responsive caregiver as a safe base for exploration, alongside ",
              },
              { text: "insecure attachment", bold: true },
              { text: " patterns shaped by inconsistent caregiving." },
            ],
          },
        ],
        terms: [
          {
            term: "secure attachment",
            definition:
              "Emotional bond marked by comfort exploring in a caregiver's presence and reassurance upon their return.",
            sentence:
              "Mary Ainsworth's Strange Situation identified secure attachment.",
          },
          {
            term: "insecure attachment",
            definition:
              "Attachment pattern marked by anxiety, avoidance, or ambivalence toward caregivers.",
            sentence:
              "Alongside insecure attachment patterns shaped by inconsistent caregiving.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001032",
        title: "Psychosocial Stages Across Adulthood",
        paragraphs: [
          {
            parts: [
              { text: "Erik Erikson framed adolescence around resolving " },
              { text: "identity versus role confusion", bold: true },
              {
                text: ", followed in adulthood by intimacy and generativity.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "identity versus role confusion",
            definition:
              "Erikson's adolescent stage focused on developing a coherent sense of self and personal values.",
            sentence:
              "Erik Erikson framed adolescence around resolving identity versus role confusion.",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000001060",
    slug: "abnormal-psychology",
    title: "Abnormal Psychology",
    subtitle: "Understanding mental health with care and context",
    difficulty: "intermediate",
    year_levels: [3, 4],
    exam_periods: ["finals"],
    published_at: "2026-11-29T08:00:00.000Z",
    category: {
      id: "00000000-0000-4000-8000-000000000003",
      name: "Abnormal Psychology",
      slug: "abnormal-psychology",
      position: 7,
    },
    subject: {
      id: "00000000-0000-4000-8000-000000000104",
      name: "Abnormal Psychology",
      slug: "psychopathology",
      position: 1,
    },
    tags: [
      { id: "tag-mental-health", name: "Mental Health", slug: "mental-health" },
      { id: "tag-dsm", name: "Clinical", slug: "clinical" },
    ],
    authors: ["PSY E4 Clinical Faculty"],
    percent: 0,
    last_section_id: null,
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001061",
        title: "Biopsychosocial Model & Diagnostic Criteria",
        paragraphs: [
          {
            parts: [
              { text: "The " },
              { text: "biopsychosocial model", bold: true },
              {
                text: " examines biological vulnerability, psychological processes, and sociocultural context together when assessing clinically significant distress or dysfunction.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "biopsychosocial model",
            definition:
              "Integrated approach incorporating biological, psychological, and social-cultural levels of analysis.",
            sentence:
              "The biopsychosocial model examines biological vulnerability, psychological processes, and sociocultural context.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001062",
        title: "Mood & Anxiety Spectrum",
        paragraphs: [
          {
            parts: [
              { text: "Generalized anxiety disorder", bold: true },
              {
                text: " involves persistent, uncontrollable worry across everyday domains for six months or longer.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "Generalized anxiety disorder",
            definition:
              "Anxiety disorder characterized by continual tense apprehension and persistent worry.",
            sentence:
              "Generalized anxiety disorder involves persistent, uncontrollable worry across everyday domains.",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000001070",
    slug: "psychological-research-methods",
    title: "Research Methods",
    subtitle: "Turning questions into trustworthy evidence",
    difficulty: "beginner",
    year_levels: [1, 2],
    exam_periods: ["prelims"],
    published_at: "2026-11-18T08:00:00.000Z",
    category: {
      id: "cat-research",
      name: "Psychological Research",
      slug: "psychological-research",
      position: 8,
    },
    subject: {
      id: "sub-research",
      name: "Psychological Research",
      slug: "research-methods",
      position: 1,
    },
    tags: [
      { id: "tag-research", name: "Research", slug: "research" },
      { id: "tag-ethics", name: "Ethics", slug: "ethics" },
    ],
    authors: ["PSY E4 Research Methods Team"],
    percent: 0,
    last_section_id: null,
    sections: [
      {
        id: "00000000-0000-4000-8000-000000001071",
        title: "Experimental Design & Variables",
        paragraphs: [
          {
            parts: [
              { text: "Researchers manipulate the " },
              { text: "independent variable", bold: true },
              {
                text: " and measure changes in the ",
              },
              { text: "dependent variable", bold: true },
              {
                text: " while using random assignment to control confounding factors.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "independent variable",
            definition:
              "Experimental factor that is manipulated; the variable whose effect is being studied.",
            sentence: "Researchers manipulate the independent variable.",
          },
          {
            term: "dependent variable",
            definition:
              "Outcome factor measured in an experiment that may change in response to manipulations.",
            sentence: "Researchers measure changes in the dependent variable.",
          },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000001072",
        title: "Research Ethics & Informed Consent",
        paragraphs: [
          {
            parts: [
              { text: "Ethical psychological studies require " },
              { text: "informed consent", bold: true },
              {
                text: " prior to participation and thorough debriefing afterward.",
              },
            ],
          },
        ],
        terms: [
          {
            term: "informed consent",
            definition:
              "Ethical principle that research participants be told enough to enable them to choose whether they wish to participate.",
            sentence:
              "Ethical psychological studies require informed consent prior to participation.",
          },
        ],
      },
    ],
  },
];

function previewItemFromSeed(seed: PreviewModuleSeed): StudyLibraryItem {
  return {
    id: seed.id,
    slug: seed.slug,
    title: seed.title,
    subtitle: seed.subtitle,
    difficulty: seed.difficulty,
    year_levels: seed.year_levels,
    exam_periods: seed.exam_periods,
    cover_path: null,
    status: "published",
    published_at: seed.published_at,
    subject: {
      id: seed.subject.id,
      name: seed.subject.name,
      category: {
        id: seed.category.id,
        name: seed.category.name,
        slug: seed.category.slug,
      },
    },
    tags: seed.tags,
    progress: {
      percent: seed.percent,
      last_section_id: seed.last_section_id,
      completed_at: seed.percent >= 100 ? "2026-12-02T14:20:00.000Z" : null,
    },
    sectionCount: seed.sections.length,
  };
}

function previewLabels() {
  const categoriesMap = new Map<
    string,
    { id: string; name: string; slug: string; position: number }
  >();
  const subjectsMap = new Map<
    string,
    {
      id: string;
      category_id: string;
      name: string;
      slug: string;
      position: number;
    }
  >();
  const tagsMap = new Map<string, { id: string; name: string; slug: string }>();

  for (const m of PREVIEW_CATALOG) {
    categoriesMap.set(m.category.id, m.category);
    subjectsMap.set(m.subject.id, {
      ...m.subject,
      category_id: m.category.id,
    });
    for (const t of m.tags) tagsMap.set(t.id, t);
  }

  return {
    categories: Array.from(categoriesMap.values()).sort(
      (a, b) => a.position - b.position,
    ),
    subjects: Array.from(subjectsMap.values()).sort(
      (a, b) => a.position - b.position,
    ),
    tags: Array.from(tagsMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
  };
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function previewSearchContent(rawQuery: string): SearchModuleGroup[] {
  const q = rawQuery.trim();
  if (!q) return [];
  const words = q
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  if (words.length === 0) return [];

  const highlightRe = new RegExp(`(${words.map(escapeRegExp).join("|")})`, "gi");
  const groups: SearchModuleGroup[] = [];

  for (const mod of PREVIEW_CATALOG) {
    const hits: SearchHit[] = [];
    for (const sec of mod.sections) {
      const plain = sec.paragraphs
        .map((p) => p.parts.map((pt) => pt.text).join(""))
        .join(" ");
      const haystack = `${sec.title} ${plain}`.toLowerCase();
      if (words.some((w) => haystack.includes(w))) {
        const snippet = plain.replace(highlightRe, "<mark>$1</mark>");
        hits.push({
          module_id: mod.id,
          slug: mod.slug,
          module_title: mod.title,
          section_id: sec.id,
          section_title: sec.title,
          snippet,
          rank: 1,
        });
      }
    }
    if (hits.length > 0) {
      groups.push({ slug: mod.slug, title: mod.title, hits });
    }
  }
  return groups;
}

function filterPreviewCatalog(f: LibraryFilters): StudyLibraryItem[] {
  const q = f.q?.trim().toLowerCase() ?? "";
  let list = PREVIEW_CATALOG.filter((m) => {
    if (f.category && m.category.slug !== f.category) return false;
    if (f.subject && m.subject.id !== f.subject) return false;
    if (f.difficulty && m.difficulty !== f.difficulty) return false;
    if (f.year && !m.year_levels.includes(f.year)) return false;
    if (f.tags?.length && !f.tags.every((slug) => m.tags.some((t) => t.slug === slug))) {
      return false;
    }
    if (q) {
      const bodyText = m.sections
        .map(
          (s) =>
            `${s.title} ${s.paragraphs
              .map((p) => p.parts.map((pt) => pt.text).join(""))
              .join(" ")}`,
        )
        .join(" ");
      const hay = `${m.title} ${m.subtitle} ${m.subject.name} ${m.category.name} ${m.tags
        .map((t) => t.name)
        .join(" ")} ${bodyText}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).map(previewItemFromSeed);

  if (f.sort === "az") {
    list = [...list].sort((a, b) => a.title.localeCompare(b.title));
  } else {
    list = [...list].sort((a, b) =>
      (b.published_at ?? "").localeCompare(a.published_at ?? ""),
    );
  }
  return list;
}

/**
 * Loads Study Library modules, label taxonomies, section counts, and optional
 * deep-content search snippets via the real cookie-based RLS helpers.
 */
export async function loadStudyLibraryData(
  filters: LibraryFilters = {},
): Promise<StudyLibraryPayload> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    const labels = previewLabels();
    return {
      isPreviewMode: true,
      modules: filterPreviewCatalog(filters),
      categories: labels.categories,
      subjects: labels.subjects,
      tags: labels.tags,
      searchGroups: filters.q?.trim() ? previewSearchContent(filters.q) : [],
    };
  }

  const ctx = await getPageViewer("/study");
  const queryText = filters.q?.trim() ?? "";

  const [modules, labels, sectionRowsRes, searchGroups] = await Promise.all([
    listLibraryModules(ctx, filters),
    getLabels(ctx),
    ctx.supabase.from("sections").select("module_id").is("deleted_at", null),
    queryText ? searchContent(ctx, queryText) : Promise.resolve([]),
  ]);

  const counts = new Map<string, number>();
  for (const row of (sectionRowsRes.data ?? []) as { module_id: string }[]) {
    counts.set(row.module_id, (counts.get(row.module_id) ?? 0) + 1);
  }

  return {
    isPreviewMode: false,
    modules: modules.map((m) => ({
      ...m,
      sectionCount: counts.get(m.id) ?? 0,
    })),
    categories: labels.categories,
    subjects: labels.subjects,
    tags: labels.tags,
    searchGroups,
  };
}

export type ReaderPeerModule = {
  id: string;
  slug: string;
  title: string;
  subjectName: string | null;
};

/**
 * Loads a single published module (or draft for admins, enforced by RLS)
 * together with its ordered sections, reading progress, key terms, and peer modules.
 */
export async function loadReaderModuleData(
  slug: string,
): Promise<{
  isPreviewMode: boolean;
  module: EnrichedReaderModule;
  peerModules: ReaderPeerModule[];
  requestedSlug: string;
}> {
  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    const found = PREVIEW_CATALOG.find((m) => m.slug === slug);
    const seed =
      found ?? (slug.startsWith("uploaded-") ? PREVIEW_CATALOG[0] : null);
    if (!seed) notFound();

    const sections = seed.sections.map((sec, idx) => ({
      id: sec.id,
      position: idx,
      title: sec.title,
      content: buildSectionDoc(sec.id, sec.title, sec.paragraphs),
    }));

    const keyTerms: ReaderKeyTerm[] = seed.sections.flatMap((sec) =>
      sec.terms.map((t, idx) => ({
        id: `${sec.id}-term-${idx}`,
        section_id: sec.id,
        term: t.term,
        normalized: normalizeTerm(t.term),
        definition: t.definition,
        sentence: t.sentence,
      })),
    );

    const peerModules: ReaderPeerModule[] = PREVIEW_CATALOG.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
      subjectName: m.subject.name,
    }));

    return {
      isPreviewMode: true,
      requestedSlug: slug,
      peerModules,
      module: {
        id: seed.id,
        slug: seed.slug,
        title: seed.title,
        subtitle: seed.subtitle,
        subject_id: seed.subject.id,
        difficulty: seed.difficulty,
        year_levels: seed.year_levels,
        exam_periods: seed.exam_periods,
        cover_path: null,
        footer: null,
        status: "published",
        question_mix: "auto_and_manual",
        published_at: seed.published_at,
        deleted_at: null,
        editing_by: null,
        editing_heartbeat_at: null,
        created_at: seed.published_at,
        updated_at: seed.published_at,
        subject: {
          id: seed.subject.id,
          name: seed.subject.name,
          category: { id: seed.category.id, name: seed.category.name },
        },
        authors: seed.authors.map((name, position) => ({ name, position })),
        tags: seed.tags,
        sections,
        termNormalized: keyTerms.map((k) => k.normalized),
        progress: {
          percent: seed.percent,
          last_section_id: seed.last_section_id,
        },
        keyTerms,
      },
    };
  }

  const ctx = await getPageViewer(`/study/${slug}`);
  const [mod, libraryList] = await Promise.all([
    getReaderModule(ctx, { slug }),
    listLibraryModules(ctx, { sort: "az" }),
  ]);
  if (!mod) notFound();

  const originalSourcePath =
    mod.original_format_kind &&
    mod.original_file_path === `${mod.id}/source.${mod.original_format_kind}`
      ? mod.original_file_path
      : null;
  const projectionPath =
    mod.original_format_kind !== "pdf" &&
    mod.original_projection_path === `${mod.id}/projection.html`
      ? mod.original_projection_path
      : null;
  // Guests can't read the private originals bucket themselves. The module was loaded
  // through the guest read policy, so it is published: sign its files server-side.
  const storage = ctx.user ? ctx.supabase.storage : createAdminClient().storage;
  const [sourceSigned, projectionSigned] = await Promise.all([
    originalSourcePath
      ? storage.from("module-originals").createSignedUrl(originalSourcePath, 3600)
      : Promise.resolve(null),
    projectionPath
      ? storage.from("module-originals").createSignedUrl(projectionPath, 3600)
      : Promise.resolve(null),
  ]);

  const { data: termsData } = await ctx.supabase
    .from("key_terms")
    .select("id, section_id, term, normalized, definition, sentence")
    .eq("module_id", mod.id)
    .eq("is_enabled", true);

  const peerModules: ReaderPeerModule[] = libraryList.map((m) => ({
    id: m.id,
    slug: m.slug,
    title: m.title,
    subjectName: m.subject?.name ?? null,
  }));

  return {
    isPreviewMode: false,
    requestedSlug: slug,
    peerModules,
    module: {
      ...mod,
      originalFileUrl: sourceSigned?.data?.signedUrl ?? null,
      originalProjectionUrl: projectionSigned?.data?.signedUrl ?? null,
      keyTerms: ((termsData ?? []) as ReaderKeyTerm[]).sort((a, b) =>
        a.term.localeCompare(b.term),
      ),
    },
  };
}

const SUGGESTED_TERM_COUNT = 6;

/**
 * Picks a stable-for-the-day sample of distinct terms so the chips don't
 * reshuffle on every search keystroke but still rotate over time.
 */
function pickSuggestedTerms(terms: string[]): string[] {
  const unique = new Map<string, string>();
  for (const t of terms) {
    const trimmed = t.trim();
    if (trimmed && !unique.has(trimmed.toLowerCase())) {
      unique.set(trimmed.toLowerCase(), trimmed);
    }
  }
  const list = Array.from(unique.values()).sort((a, b) => a.localeCompare(b));
  let seed = Math.floor(Date.now() / 86_400_000) || 1;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, SUGGESTED_TERM_COUNT);
}

/** Suggested search chips drawn from enabled key terms of published modules. */
async function loadSuggestedTerms(ctx: ViewerContext): Promise<string[]> {
  const { data, error } = await ctx.supabase
    .from("key_terms")
    .select("term, module:modules!inner(status, deleted_at)")
    .eq("is_enabled", true)
    .eq("module.status", "published")
    .is("module.deleted_at", null)
    .limit(500);
  if (error) {
    console.error("[loadSuggestedTerms]", error.message);
    return [];
  }
  return pickSuggestedTerms(
    ((data ?? []) as { term: string }[]).map((row) => row.term),
  );
}

/**
 * Loads global Study Search results (`/search?q=...`) combining full-text
 * section snippet matches (`searchContent`) and matching published modules.
 */
export async function loadSearchPageData(
  rawQuery?: string,
): Promise<SearchPagePayload> {
  const query = (rawQuery ?? "").trim().slice(0, 200);

  if (!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED) {
    return {
      isPreviewMode: true,
      query,
      matchingModules: query ? filterPreviewCatalog({ q: query }) : [],
      searchGroups: query ? previewSearchContent(query) : [],
      suggestedTerms: pickSuggestedTerms(
        PREVIEW_CATALOG.flatMap((m) =>
          m.sections.flatMap((s) => s.terms.map((t) => t.term)),
        ),
      ),
    };
  }

  const ctx = await getPageViewer("/search");
  if (!query) {
    return {
      isPreviewMode: false,
      query: "",
      matchingModules: [],
      searchGroups: [],
      suggestedTerms: await loadSuggestedTerms(ctx),
    };
  }

  const [suggestedTerms, matchingModules, searchGroups, sectionRowsRes] = await Promise.all([
    loadSuggestedTerms(ctx),
    listLibraryModules(ctx, { q: query }),
    searchContent(ctx, query),
    ctx.supabase.from("sections").select("module_id").is("deleted_at", null),
  ]);

  const counts = new Map<string, number>();
  for (const row of (sectionRowsRes.data ?? []) as { module_id: string }[]) {
    counts.set(row.module_id, (counts.get(row.module_id) ?? 0) + 1);
  }

  return {
    isPreviewMode: false,
    query,
    matchingModules: matchingModules.map((m) => ({
      ...m,
      sectionCount: counts.get(m.id) ?? 0,
    })),
    searchGroups,
    suggestedTerms,
  };
}

/**
 * Shared server-only snapshot of the preview catalog for Practice, Flashcards,
 * Challenge, Account, and Admin preview loaders when Supabase env vars are absent.
 */
export function getPreviewCatalogSnapshot() {
  const labels = previewLabels();
  const modules = PREVIEW_CATALOG.map((seed) => {
    const sections = seed.sections.map((sec, idx) => ({
      id: sec.id,
      position: idx,
      title: sec.title,
      content: buildSectionDoc(sec.id, sec.title, sec.paragraphs),
      content_text: sec.paragraphs.map((p) => p.parts.map((pt) => pt.text).join("")).join("\n\n"),
    }));
    const terms = seed.sections.flatMap((sec) =>
      sec.terms.map((t, idx) => ({
        id: `${sec.id}-term-${idx}`,
        module_id: seed.id,
        section_id: sec.id,
        term: t.term,
        normalized: normalizeTerm(t.term),
        definition: t.definition,
        sentence: t.sentence,
        source: "bold" as const,
        is_enabled: true,
        hidden_types: [] as ("multiple_choice" | "identification" | "true_false")[],
        accepted_answers: [] as string[],
      })),
    );
    return {
      ...previewItemFromSeed(seed),
      authors: seed.authors,
      sections,
      terms,
    };
  });

  return {
    modules,
    categories: labels.categories,
    subjects: labels.subjects,
    tags: labels.tags,
  };
}

