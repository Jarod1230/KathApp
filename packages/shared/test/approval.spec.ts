import { describe, expect, it } from 'vitest';
import { approvalLevelOf } from '../src/index';

describe('approvalLevelOf (ADR 0011)', () => {
  it('has no level for anything but an approval', () => {
    for (const standing of ['under_examination', 'cautioned', 'not_approved'] as const) {
      expect(
        approvalLevelOf({ track: 'cause_of_saints', standing, authorityLevel: 'holy_see' }),
      ).toBeNull();
    }
  });

  it('puts a cause of saints on its own level, whatever authority is stored', () => {
    expect(
      approvalLevelOf({ track: 'cause_of_saints', standing: 'approved', authorityLevel: 'diocesan' }),
    ).toBe('cause_of_saints');
  });

  it('otherwise takes the recorded authority, and null when there is none', () => {
    expect(
      approvalLevelOf({ track: 'other', standing: 'approved', authorityLevel: 'diocesan' }),
    ).toBe('diocesan');
    expect(
      approvalLevelOf({ track: 'alleged_phenomenon', standing: 'approved', authorityLevel: 'holy_see' }),
    ).toBe('holy_see');
    expect(approvalLevelOf({ track: 'other', standing: 'approved' })).toBeNull();
  });
});
