import { useTranslation } from 'react-i18next';
import { APPROVAL_LEVELS, type ApprovalLevel } from '@kathapp/shared';
import { ApprovalLevelIcon } from './ApprovalLevelIcon';
import { StandingDot } from './StandingBadge';

/**
 * The "Anerkannt" filter chip. Once ticked it opens to the right into one
 * joined capsule with the three approval levels (ADR 0011), highest first:
 * the levels read as part of "Anerkannt", not as a second row of filters.
 * No level ticked means every level.
 *
 * Works controlled (map: `checked`, `levels`, callbacks) and as plain form
 * fields named `standing` and `level` (list form: `defaultChecked`,
 * `defaultLevels`, `open` from the parent).
 */
export function ApprovedFilter({
  open,
  checked,
  defaultChecked,
  onCheckedChange,
  levels,
  defaultLevels,
  onToggleLevel,
  floating = false,
}: {
  /** Whether the levels are shown; follows the approved checkbox. */
  open: boolean;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  levels?: readonly ApprovalLevel[];
  defaultLevels?: readonly ApprovalLevel[];
  onToggleLevel?: (level: ApprovalLevel) => void;
  /** Over the map: lift the capsule off the background. */
  floating?: boolean;
}) {
  const { t } = useTranslation('entity');
  const controlled = checked !== undefined;
  return (
    <div
      data-testid="approved-filter"
      data-open={open ? 'true' : 'false'}
      className={`approved-filter inline-flex shrink-0 items-stretch rounded-full text-sm font-medium ${
        floating ? 'shadow-elev-1' : ''
      }`}
    >
      <label className="approved-filter__main inline-flex cursor-pointer select-none items-center gap-2 rounded-full px-3.5 py-1.5">
        <input
          type="checkbox"
          name="standing"
          value="approved"
          {...(controlled
            ? { checked, onChange: (e) => onCheckedChange?.(e.currentTarget.checked) }
            : {
                defaultChecked,
                onChange: (e) => onCheckedChange?.(e.currentTarget.checked),
              })}
          className="sr-only"
        />
        <StandingDot standing="approved" />
        {t('standing.approved')}
      </label>
      {open ? (
        <fieldset className="approved-filter__levels flex items-stretch">
          <legend className="sr-only">{t('level.filterLabel')}</legend>
          {APPROVAL_LEVELS.map((value) => (
            <label
              key={value}
              title={t(`level.hint_${value}`)}
              data-level={value}
              className="approved-filter__level inline-flex cursor-pointer select-none items-center gap-1.5 px-3 py-1.5"
            >
              <input
                type="checkbox"
                name="level"
                value={value}
                {...(onToggleLevel
                  ? {
                      checked: levels?.includes(value) ?? false,
                      onChange: () => onToggleLevel(value),
                    }
                  : { defaultChecked: defaultLevels?.includes(value) ?? false })}
                className="sr-only"
              />
              <ApprovalLevelIcon level={value} className="h-[0.95rem] w-[0.95rem]" />
              <span className="whitespace-nowrap md:hidden">{t(`level.short_${value}`)}</span>
              <span className="hidden whitespace-nowrap md:inline">{t(`level.${value}`)}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
