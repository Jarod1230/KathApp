import { useTranslation } from 'react-i18next';
import { APPROVAL_LEVELS, type ApprovalLevel } from '@kathapp/shared';

/**
 * Sub-filter of "Anerkannt" (ADR 0011): who approved it, highest level
 * first. Nothing selected means every level. Used controlled on the map
 * (`selected` + `onToggle`) and as plain form checkboxes named `level` in
 * the filter form of the miracle list (`defaultSelected`).
 */
export function ApprovalLevelChips({
  selected,
  defaultSelected,
  onToggle,
  floating = false,
}: {
  selected?: readonly ApprovalLevel[];
  defaultSelected?: readonly ApprovalLevel[];
  onToggle?: (level: ApprovalLevel) => void;
  /** Over the map: chips carry a shadow to stand off the background. */
  floating?: boolean;
}) {
  const { t } = useTranslation('entity');
  return (
    <fieldset
      data-testid="approval-levels"
      className="flex shrink-0 items-center gap-1.5 md:flex-wrap"
    >
      <legend className="sr-only">{t('level.filterLabel')}</legend>
      <span
        aria-hidden="true"
        className={`shrink-0 text-xs font-semibold uppercase tracking-wide text-muted ${
          floating ? 'rounded-full bg-surface/90 px-2.5 py-1 shadow-elev-1 backdrop-blur' : 'pl-1 pr-0.5'
        }`}
      >
        {t('level.filterLabel')}
      </span>
      {APPROVAL_LEVELS.map((value) => (
        <label
          key={value}
          title={t(`level.hint_${value}`)}
          className={`chip-toggle inline-flex shrink-0 cursor-pointer select-none items-center rounded-full px-3 py-1 text-[0.8125rem] font-medium ${
            floating ? 'shadow-elev-1' : ''
          }`}
        >
          <input
            type="checkbox"
            name="level"
            value={value}
            {...(onToggle
              ? {
                  checked: selected?.includes(value) ?? false,
                  onChange: () => onToggle(value),
                }
              : { defaultChecked: defaultSelected?.includes(value) ?? false })}
            className="sr-only"
          />
          {t(`level.${value}`)}
        </label>
      ))}
    </fieldset>
  );
}
