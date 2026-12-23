import { expect, test } from 'vitest';
import { bnDigits } from './LangContext';

test('a Bangla date has Bangla digits', () => {
  expect(bnDigits('31 আগস্ট 2026')).toBe('৩১ আগস্ট ২০২৬');
});
