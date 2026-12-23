import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { Types } from 'mongoose';
import { z } from 'zod';
import AppError from '../../errors/AppError';
import { COURSE_CODE, GRADES, SEMESTER, semesterKey, transcript } from '../../utils/grades';
import { mustBeId } from '../../utils/ownership';
import { findCourse, prerequisitesFor } from '../course/course.controller';
import Course from '../course/course.model';
import Plan from './planner.model';

const planFor = async (userId: Types.ObjectId) =>
  (await Plan.findOne({ owner: userId })) || (await Plan.create({ owner: userId }));

export async function present(userId: Types.ObjectId, program?: string) {
  const plan = await Plan.findOne({ owner: userId })
    .populate('semesters.courses', 'code title credits prerequisites recommended programPrerequisites')
    .lean();
  if (!plan) {
    return { semesters: [], records: [], summary: { cgpa: null, credits: 0, attempted: 0, planned: 0, standing: null } };
  }

  const { counted, cgpa, earned, attempted, standing } = transcript(plan.records);
  const passed = new Set([...counted].filter((r) => !['F', 'I', 'W'].includes(r.grade)).map((r) => r.code));

  const semesters = [...plan.semesters].sort((a, b) => semesterKey(a.name) - semesterKey(b.name));
  const before = new Set(passed);
  let planned = 0;
  const shaped = semesters.map((s) => {
    const courses = (s.courses as any[]).filter(Boolean).map((c) => ({
      ...c,
      missing: prerequisitesFor(c, program).filter((p: string) => !before.has(p)),
      advised: (c.recommended || []).filter((p: string) => !before.has(p)),
    }));
    courses.forEach((c) => before.add(c.code));
    const credits = courses.reduce((n, c) => n + (c.credits ?? 3), 0);
    planned += credits;
    return { _id: s._id, name: s.name, courses, credits };
  });

  return {
    semesters: shaped,
    records: plan.records
      .map((r) => ({ ...r, counted: counted.has(r) }))
      .sort((a, b) => semesterKey(b.semester) - semesterKey(a.semester) || a.code.localeCompare(b.code)),
    summary: { cgpa, credits: earned, attempted, planned, standing },
  };
}

export const getPlan = async (req: Request, res: Response) => {
  res.json(await present(req.user._id, req.user.department));
};

const semesterName = z.object({
  name: z.string().trim().regex(SEMESTER, 'Semester looks like Fall 2026.'),
});

export const addSemester = async (req: Request, res: Response) => {
  const { name } = semesterName.parse(req.body);
  const plan = await planFor(req.user._id);
  if (plan.semesters.some((s) => s.name === name)) {
    throw new AppError(httpStatus.CONFLICT, `${name} is already in your plan.`);
  }
  if (plan.semesters.length >= 16) {
    throw new AppError(httpStatus.BAD_REQUEST, 'That is enough semesters for one degree.');
  }
  plan.semesters.push({ name, courses: [] });
  await plan.save();
  res.status(201).json(await present(req.user._id, req.user.department));
};

const loadSemester = async (req: Request) => {
  mustBeId(req.params.id, 'That semester');
  const plan = await planFor(req.user._id);
  const semester = plan.semesters.id(req.params.id);
  if (!semester) throw new AppError(httpStatus.NOT_FOUND, 'That semester is not in your plan.');
  return { plan, semester };
};

export const removeSemester = async (req: Request, res: Response) => {
  const { plan, semester } = await loadSemester(req);
  semester.deleteOne();
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};

export const planCourse = async (req: Request, res: Response) => {
  const { plan, semester } = await loadSemester(req);
  const course = await findCourse(String(req.body?.course || ''));
  if (plan.semesters.some((s) => s.courses.some((c) => String(c) === String(course._id)))) {
    throw new AppError(httpStatus.CONFLICT, `${course.code} is already planned.`);
  }
  if (plan.records.some((r) => r.code === course.code && !['F', 'I', 'W'].includes(r.grade))) {
    throw new AppError(httpStatus.CONFLICT, `You have already passed ${course.code}.`);
  }
  if (semester.courses.length >= 7) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Seven courses is the most one semester can hold.');
  }
  semester.courses.push(course._id);
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};

export const unplanCourse = async (req: Request, res: Response) => {
  const { plan, semester } = await loadSemester(req);
  semester.courses = semester.courses.filter((c) => String(c) !== req.params.courseId) as any;
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};

const bulkSchema = z.object({
  // replace: the whole plan becomes these semesters (an import). set: only these semesters change.
  mode: z.enum(['replace', 'set']).default('set'),
  semesters: z
    .array(
      z.object({
        name: z.string().trim().regex(SEMESTER, 'Semester looks like Fall 2026.'),
        courses: z
          .array(z.string().trim().toUpperCase().regex(COURSE_CODE, 'A course code looks like CSE220.'))
          .max(7, 'Seven courses is the most one semester can hold.'),
      })
    )
    .max(16, 'That is enough semesters for one degree.'),
});

/** Write several semesters at once: used to apply a suggested plan or to import a saved one. */
export const saveSemesters = async (req: Request, res: Response) => {
  const { mode, semesters } = bulkSchema.parse(req.body);
  const names = semesters.map((s) => s.name);
  if (new Set(names).size !== names.length) throw new AppError(httpStatus.BAD_REQUEST, 'A semester appears twice.');
  const codes = [...new Set(semesters.flatMap((s) => s.courses))];
  const found = await Course.find({ code: { $in: codes } }, '_id code').lean();
  const idOf = new Map(found.map((c) => [c.code, c._id]));
  const unknown = codes.filter((c) => !idOf.has(c));
  if (unknown.length) throw new AppError(httpStatus.BAD_REQUEST, `Not in the catalogue: ${unknown.join(', ')}.`);

  const plan = await planFor(req.user._id);
  const passed = new Set(plan.records.filter((r) => !['F', 'I', 'W'].includes(r.grade)).map((r) => r.code));
  if (mode === 'replace') plan.semesters = [] as any;

  // a course sits in one semester only, so the new placement wins over an old one
  const moving = new Set(codes.map((c) => String(idOf.get(c))));
  plan.semesters.forEach((s: any) => {
    if (!names.includes(s.name)) s.courses = s.courses.filter((c: unknown) => !moving.has(String(c)));
  });
  for (const s of semesters) {
    const ids = [...new Set(s.courses)].filter((c) => !passed.has(c)).map((c) => idOf.get(c));
    const existing = plan.semesters.find((x) => x.name === s.name);
    if (existing) existing.courses = ids as any;
    else plan.semesters.push({ name: s.name, courses: ids as any });
  }
  if (plan.semesters.length > 16) throw new AppError(httpStatus.BAD_REQUEST, 'That is enough semesters for one degree.');
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};

const recordSchema = z.object({
  code: z.string().trim().toUpperCase().regex(COURSE_CODE, 'A course code looks like CSE220.'),
  title: z.string().trim().max(120).optional(),
  credits: z.coerce.number().min(0, 'Credits run from 0 to 6.').max(6, 'Credits run from 0 to 6.').optional(),
  grade: z.enum(GRADES, { error: 'Pick a grade.' }),
  semester: z.string().trim().regex(SEMESTER, 'Semester looks like Spring 2025.').or(z.literal('')).default(''),
});

async function shapeRecords(input: z.infer<typeof recordSchema>[]) {
  const known = new Map(
    (await Course.find({ code: { $in: input.map((r) => r.code) } }, 'code title credits').lean()).map((c) => [c.code, c])
  );
  return input.map((r) => ({
    code: r.code,
    title: r.title || known.get(r.code)?.title || '',
    credits: r.credits ?? known.get(r.code)?.credits ?? 3,
    grade: r.grade,
    semester: r.semester,
  }));
}

async function unplanPassed(plan: any, codes: string[]) {
  const ids = new Set((await Course.find({ code: { $in: codes } }, '_id').lean()).map((c) => String(c._id)));
  plan.semesters.forEach((s: any) => {
    s.courses = s.courses.filter((c: unknown) => !ids.has(String(c)));
  });
}

export const saveRecord = async (req: Request, res: Response) => {
  const [record] = await shapeRecords([recordSchema.parse(req.body)]);
  const plan = await planFor(req.user._id);
  plan.records = plan.records.filter((r) => !(r.code === record.code && r.semester === record.semester)) as any;
  if (plan.records.length >= 150) throw new AppError(httpStatus.BAD_REQUEST, 'That is more courses than one degree holds.');
  plan.records.push(record);
  if (!['F', 'I', 'W'].includes(record.grade)) await unplanPassed(plan, [record.code]);
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};

const importSchema = z.object({
  records: z.array(recordSchema).min(1, 'No courses found to import.').max(150, 'That is more courses than one degree holds.'),
});

export const importRecords = async (req: Request, res: Response) => {
  const { records } = importSchema.parse(req.body);
  const plan = await planFor(req.user._id);
  plan.records = (await shapeRecords(records)) as any;
  await unplanPassed(plan, records.filter((r) => !['F', 'I', 'W'].includes(r.grade)).map((r) => r.code));
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};

export const removeRecord = async (req: Request, res: Response) => {
  mustBeId(req.params.id, 'That grade');
  const plan = await planFor(req.user._id);
  plan.records = plan.records.filter((r) => String(r._id) !== req.params.id) as any;
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};

export const clearRecords = async (req: Request, res: Response) => {
  const plan = await planFor(req.user._id);
  plan.records = [] as any;
  await plan.save();
  res.json(await present(req.user._id, req.user.department));
};
