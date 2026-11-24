import { describe, expect, it } from 'vitest';
import { bearingOf, DEGREES } from './bearing';

const calm = { overdue: 0, dueSoon: 0, missing: 0, planned: 4, courses: 4, cgpa: 3.4 };

describe('bearingOf', () => {
  it('rests at north when nothing is urgent', () => {
    expect(bearingOf(calm)).toBe('due');
    expect(DEGREES[bearingOf(calm)]).toBe(0);
  });

  it('points at overdue work before anything else', () => {
    expect(bearingOf({ ...calm, overdue: 1, cgpa: 1.5, missing: 2, courses: 0 })).toBe('due');
  });

  it('points at progress when the CGPA is under the probation line', () => {
    expect(bearingOf({ ...calm, cgpa: 1.99, missing: 3 })).toBe('progress');
  });

  it('does not treat exactly 2.00 or no CGPA as trouble', () => {
    expect(bearingOf({ ...calm, cgpa: 2 })).toBe('due');
    expect(bearingOf({ ...calm, cgpa: null })).toBe('due');
  });

  it('points at the plan when a planned course is missing a prerequisite', () => {
    expect(bearingOf({ ...calm, missing: 1, dueSoon: 3 })).toBe('plan');
  });

  it('points at due work when something is close and the plan is fine', () => {
    expect(bearingOf({ ...calm, dueSoon: 1, courses: 0 })).toBe('due');
  });

  it('points at courses when none are chosen', () => {
    expect(bearingOf({ ...calm, courses: 0, planned: 0 })).toBe('courses');
  });

  it('points at the plan when courses exist but nothing is planned', () => {
    expect(bearingOf({ ...calm, planned: 0 })).toBe('plan');
  });
});
