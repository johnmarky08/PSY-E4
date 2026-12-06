import { z } from "zod";
import {
  acceptedAnswers,
  cleanText,
  difficulty,
  displayName,
  email,
  examPeriod,
  optionalText,
  password,
  questionMix,
  questionType,
  username,
  uuid,
} from "./common";

// ---------------------------------------------------------------- auth / account
export const signInSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your username or email.").max(254),
  password: z.string().min(1, "Enter your password.").max(72),
  next: z.string().max(512).optional(),
});

export const signUpSchema = z.object({
  email,
  username,
  displayName,
  password,
});

export const emailOnlySchema = z.object({ email });

export const updatePasswordSchema = z.object({ password });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(72),
  newPassword: password,
});

export const profileSchema = z.object({
  displayName,
  course: optionalText(80),
  yearLevel: z.number().int().min(1).max(6).nullable().optional(),
  section: optionalText(20),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password.").max(72),
  confirm: z.literal("DELETE", { message: 'Type "DELETE" to confirm.' }),
});

// ---------------------------------------------------------------- modules
export const moduleMetaSchema = z.object({
  title: cleanText(160, 1),
  subtitle: optionalText(200),
  subject_id: uuid.nullable().optional().transform((v) => v ?? null),
  difficulty: difficulty.nullable().optional().transform((v) => v ?? null),
  year_levels: z.array(z.number().int().min(1).max(6)).max(6).default([]).transform((a) => Array.from(new Set(a)).sort()),
  exam_periods: z.array(examPeriod).max(3).default([]).transform((a) => Array.from(new Set(a))),
  cover_path: z.string().max(200).nullable().optional().transform((v) => v ?? null),
  footer: z.unknown().optional().nullable(),
  question_mix: questionMix.default("auto_and_manual"),
  authors: z.array(cleanText(100, 1)).max(20).default([]),
  tags: z.array(cleanText(40, 1)).max(30).default([]),
});

export const saveModuleSchema = z.object({
  moduleId: uuid,
  expectedUpdatedAt: z.string().min(10).max(40),
  meta: moduleMetaSchema,
  doc: z.unknown(),
});

const originalFileSchema = z
  .object({
    fileName: z.string().trim().min(1).max(240).refine((name) => !name.includes("/") && !name.includes(String.fromCharCode(92)) && !name.includes(String.fromCharCode(0)), "Invalid file name."),
    kind: z.enum(["docx", "pdf", "pptx"]),
    size: z.number().int().min(1).max(30 * 1024 * 1024),
  })
  .refine((file) => file.fileName.toLowerCase().endsWith(`.${file.kind}`), {
    message: "File extension does not match its format.",
    path: ["fileName"],
  });

export const createModuleSchema = z.object({
  id: uuid.optional(),
  title: cleanText(160, 1),
  doc: z.unknown().optional(),
  originalFile: originalFileSchema.optional(),
});

export const setStatusSchema = z.object({ moduleId: uuid, status: z.enum(["draft", "published"]) });

// ---------------------------------------------------------------- terms
export const glossaryTermSchema = z.object({
  moduleId: uuid,
  sectionId: uuid,
  term: cleanText(120, 1),
  definition: cleanText(600, 1),
});

export const updateTermSchema = z.object({
  termId: uuid,
  is_enabled: z.boolean().optional(),
  definition: optionalText(600).optional(),
  accepted_answers: acceptedAnswers.optional(),
  hidden_types: z.array(questionType).max(3).optional().transform((a) => (a ? Array.from(new Set(a)) : a)),
});

export const suggestionSchema = z.object({
  moduleId: uuid,
  sectionId: uuid,
  term: cleanText(120, 1),
  sentence: cleanText(600, 1),
});

// ---------------------------------------------------------------- manual questions
const choiceSchema = z.object({ id: z.string().regex(/^[a-f]$/), text: cleanText(300, 1) });

const questionBase = {
  moduleId: uuid,
  sectionId: uuid.nullable().optional().transform((v) => v ?? null),
  prompt: cleanText(1000, 1),
  promptImagePath: z.string().max(200).nullable().optional().transform((v) => v ?? null),
  explanation: optionalText(1000),
};

export const questionSchema = z.discriminatedUnion("type", [
  z
    .object({
      ...questionBase,
      type: z.literal("multiple_choice"),
      choices: z.array(choiceSchema).min(2).max(6),
      correctChoiceId: z.string().regex(/^[a-f]$/),
    })
    .refine((q) => new Set(q.choices.map((c) => c.id)).size === q.choices.length, {
      message: "Choice ids must be unique.",
      path: ["choices"],
    })
    .refine((q) => q.choices.some((c) => c.id === q.correctChoiceId), {
      message: "The correct choice must be one of the choices.",
      path: ["correctChoiceId"],
    }),
  z.object({
    ...questionBase,
    type: z.literal("identification"),
    answer: cleanText(200, 1),
    acceptedAnswers: acceptedAnswers.default([]),
  }),
  z.object({ ...questionBase, type: z.literal("true_false"), isTrue: z.boolean() }),
]);

export const reorderSchema = z.object({ moduleId: uuid, ids: z.array(uuid).min(1).max(1000) });

// ---------------------------------------------------------------- flashcards
export const flashcardSchema = z.object({
  moduleId: uuid,
  front: cleanText(500, 1),
  back: cleanText(1000, 1),
  frontImagePath: z.string().max(200).nullable().optional().transform((v) => v ?? null),
  backImagePath: z.string().max(200).nullable().optional().transform((v) => v ?? null),
});

export const createUserFlashcardSchema = z
  .object({
    moduleId: uuid.nullable().optional().transform((v) => v ?? null),
    cardType: z.enum(["basic", "multiple_choice", "fill_blank"]),
    front: cleanText(500, 1),
    back: cleanText(1000, 1),
    choices: z.array(cleanText(200, 1)).max(6).default([]),
    explanation: optionalText(1000),
  })
  .superRefine((value, ctx) => {
    if (value.cardType === "multiple_choice") {
      if (value.choices.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["choices"],
          message: "Add at least two answer choices.",
        });
      }
      if (new Set(value.choices.map((choice) => choice.toLowerCase())).size !== value.choices.length) {
        ctx.addIssue({
          code: "custom",
          path: ["choices"],
          message: "Answer choices must be unique.",
        });
      }
      if (!value.choices.some((choice) => choice.toLowerCase() === value.back.toLowerCase())) {
        ctx.addIssue({
          code: "custom",
          path: ["back"],
          message: "Choose the correct answer from your options.",
        });
      }
    } else if (value.choices.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["choices"],
        message: "Answer choices are only used for multiple-choice cards.",
      });
    }

    if (value.cardType === "fill_blank" && !/(?:_{3,}|\[blank\])/i.test(value.front)) {
      ctx.addIssue({
        code: "custom",
        path: ["front"],
        message: "Mark the blank with [blank] or at least three underscores.",
      });
    }
  });

export const deleteUserFlashcardSchema = z.object({ id: uuid });

// ---------------------------------------------------------------- labels
export const categorySchema = z.object({ id: uuid.optional(), name: cleanText(60, 1), position: z.number().int().min(0).max(10000).default(0) });
export const subjectSchema = z.object({
  id: uuid.optional(),
  categoryId: uuid,
  name: cleanText(80, 1),
  position: z.number().int().min(0).max(10000).default(0),
});
export const tagSchema = z.object({ id: uuid.optional(), name: cleanText(40, 1) });
export const mergeTagsSchema = z.object({ sourceIds: z.array(uuid).min(1).max(50), targetId: uuid });
export const deleteLabelSchema = z.object({ kind: z.enum(["category", "subject", "tag"]), id: uuid });

// ---------------------------------------------------------------- quiz
export const startAttemptSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("practice"),
    moduleIds: z.array(uuid).min(1).max(50),
    types: z.array(questionType).min(1, "Pick at least one question type.").max(3),
    count: z.number().int().min(1).max(100),
  }),
  z.object({
    mode: z.literal("weak_spots"),
    moduleIds: z.array(uuid).max(50).optional(),
    types: z.array(questionType).min(1, "Pick at least one question type.").max(3),
    count: z.number().int().min(1).max(100),
  }),
  z.object({
    mode: z.literal("challenge"),
    challengeId: uuid,
    // Scope may be one module or a custom mix; omitted means all challenge modules.
    moduleIds: z.array(uuid).min(1).max(50).optional(),
    // Optional per-attempt override. The server validates and stores the snapshot.

    timeLimitSeconds: z.number().int().min(60).max(3600).optional(),
  }),
]);

export const submitAnswerSchema = z.object({
  attemptId: uuid,
  itemId: uuid,
  answer: z.string().max(300).nullable(),
});

// ---------------------------------------------------------------- challenges
export const challengeSchema = z
  .object({
    id: uuid.optional(),
    title: cleanText(120, 1),
    description: optionalText(500),
    moduleIds: z.array(uuid).min(1).max(200),
    questionTypes: z.array(questionType).min(1).max(3),
    questionCount: z.number().int().min(5).max(100),
    timeLimitSeconds: z.number().int().min(60).max(3600),
    isActive: z.boolean().default(true),
    startsAt: z.iso.datetime({ offset: true }).optional(),
    endsAt: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .refine((c) => !c.endsAt || !c.startsAt || Date.parse(c.endsAt) > Date.parse(c.startsAt), {
    message: "End date must be after the start date.",
    path: ["endsAt"],
  });

// ---------------------------------------------------------------- users / settings
export const createUserSchema = z.object({
  email,
  username,
  displayName,
  password,
  role: z.enum(["student", "admin"]).default("student"),
});

export const setRoleSchema = z.object({ userId: uuid, role: z.enum(["student", "admin"]) });
export const setActiveSchema = z.object({ userId: uuid, active: z.boolean() });
export const deleteUsersSchema = z.object({
  userIds: z.array(uuid).min(1).max(50).refine((ids) => new Set(ids).size === ids.length, {
    message: "User selections must be unique.",
  }),
});

const domain = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/, "Invalid domain.");

export const settingSchema = z.discriminatedUnion("key", [
  z.object({ key: z.literal("allowed_email_domains"), value: z.array(domain).max(50).transform((a) => Array.from(new Set(a))) }),
  z.object({ key: z.literal("leaderboard_show_real_names"), value: z.boolean() }),
  z.object({ key: z.literal("trash_retention_days"), value: z.number().int().min(1).max(365) }),
]);

// ---------------------------------------------------------------- progress
export const readingProgressSchema = z.object({
  moduleId: uuid,
  sectionId: uuid,
  index: z.number().int().min(0).max(10000),
  total: z.number().int().min(1).max(10000),
});

export const reviewFlashcardSchema = z
  .object({
    keyTermId: uuid.optional(),
    manualFlashcardId: uuid.optional(),
    personalFlashcardId: uuid.optional(),
    result: z.enum(["know", "learning"]),
  })
  .refine(
    (v) =>
      [v.keyTermId, v.manualFlashcardId, v.personalFlashcardId].filter(Boolean)
        .length === 1,
    {
      message: "Provide exactly one card id.",
    },
  );
