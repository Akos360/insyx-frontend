import { describe, it, expect } from 'vitest';
import { PAGE_SIZE_OPTIONS, MAX_PAGE_SIZE, parsePageSize } from './pageSize';

describe('pageSize', () => {
  it('MAX_PAGE_SIZE matches the backend\'s own cap (WorksService.MAX_LIST_LIMIT)', () => {
    expect(MAX_PAGE_SIZE).toBe(1000);
  });

  it('offers 50/100/250/1000, no option above the cap and none twice', () => {
    expect(PAGE_SIZE_OPTIONS).toEqual([50, 100, 250, 1000]);
    expect(new Set(PAGE_SIZE_OPTIONS).size).toBe(PAGE_SIZE_OPTIONS.length);
  });

  it('keeps an allowed value from the URL', () => {
    expect(parsePageSize('250', 50)).toBe(250);
  });

  it('clamps an old "All" link (10000) or any oversized value to the cap instead of sending it', () => {
    expect(parsePageSize('10000', 50)).toBe(MAX_PAGE_SIZE);
    expect(parsePageSize('5000', 50)).toBe(MAX_PAGE_SIZE);
  });

  it('falls back for missing, garbage or not-an-option values', () => {
    expect(parsePageSize(null, 50)).toBe(50);
    expect(parsePageSize('abc', 50)).toBe(50);
    expect(parsePageSize('75', 50)).toBe(50);
    expect(parsePageSize('-1', 50)).toBe(50);
  });
});
