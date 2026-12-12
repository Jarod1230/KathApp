import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ApprovedFilter } from '../../src/components/ApprovedFilter';
import '../../src/i18n';

describe('ApprovedFilter (ADR 0011)', () => {
  afterEach(cleanup);

  it('shows no levels while "approved" is closed', () => {
    render(<ApprovedFilter open={false} checked={false} />);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(1);
  });

  it('opens into the three levels, highest first, as form fields named level', () => {
    render(<ApprovedFilter open defaultChecked defaultLevels={['diocesan']} />);
    const levels = screen
      .getAllByRole('checkbox')
      .filter((c) => c.getAttribute('name') === 'level') as HTMLInputElement[];
    expect(levels.map((c) => c.value)).toEqual(['cause_of_saints', 'holy_see', 'diocesan']);
    expect(levels.map((c) => c.checked)).toEqual([false, false, true]);
  });
});
