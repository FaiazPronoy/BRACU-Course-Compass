import { describe, expect, it } from 'vitest';
import { Attempt, Grade, totals } from '../../client/src/lib/engine/grades';
import { transcript } from '../src/utils/grades';

type Row = [code: string, credits: number, grade: Grade, semester: string];

// the browser shows one CGPA and the server stores another, so they must never disagree
const CASES: Record<string, Row[]> = {
  'one course': [['CSE110', 3, 'A', 'Fall 2023']],
  'mixed grades': [['CSE110', 3, 'A-', 'Fall 2023'], ['MAT110', 3, 'B+', 'Fall 2023'], ['ENG101', 3, 'C', 'Fall 2023']],
  'half credits': [['CSE110', 1.5, 'A', 'Fall 2023'], ['CSE111', 3, 'B', 'Fall 2023']],
  'retake after an F': [['CSE220', 3, 'F', 'Fall 2023'], ['CSE220', 3, 'B', 'Spring 2024']],
  'repeat that goes down': [['CSE220', 3, 'A-', 'Fall 2023'], ['CSE220', 3, 'C', 'Spring 2024']],
  'pass, incomplete, withdrawn': [['CSE110', 3, 'A', 'Fall 2023'], ['PHY111', 3, 'W', 'Fall 2023'], ['BNG103', 3, 'I', 'Fall 2023'], ['CST301', 0, 'P', 'Fall 2023']],
  'rounding edge': [['CSE110', 3, 'A-', 'Fall 2023'], ['CSE111', 3, 'A-', 'Fall 2023'], ['CSE220', 4, 'B+', 'Spring 2024'], ['CSE221', 1.5, 'B-', 'Spring 2024']],
};

describe('client and server CGPA', () => {
  it.each(Object.keys(CASES))('agree on: %s', (name) => {
    const rows = CASES[name];
    const attempts: Attempt[] = rows.map(([code, credits, grade, semester], i) => ({ id: String(i), code, title: code, credits, grade, semester }));
    const server = transcript(rows.map(([code, credits, grade, semester]) => ({ code, credits, grade, semester })) as any);
    expect(server.cgpa).toBe(totals(attempts).cgpa);
  });
});
