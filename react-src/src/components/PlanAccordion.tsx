import { useState, type KeyboardEvent, type ReactNode } from 'react';

interface PlanAccordionProps<T> {
  plans: T[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  renderPlan: (plan: T, index: number) => ReactNode;
}

/**
 * 方案欄的手風琴（對照舊版 enchantCost / firelordSet / breedingCost 的 accordion-toggle）：
 * - 預設摺疊，外層只顯示目前選中的方案（未選過即最佳方案）
 * - 點外層展開全部方案；點選其中一個即更新外層並自動收起
 * - 只有一個方案時不可展開
 */
export function PlanAccordion<T>({ plans, selectedIndex, onSelect, renderPlan }: PlanAccordionProps<T>) {
  const [open, setOpen] = useState(false);
  const index = plans[selectedIndex] ? selectedIndex : 0;
  const selected = plans[index];
  if (!selected) return null;
  const expandable = plans.length > 1;
  const toggle = () => setOpen((value) => !value);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle();
    }
  };
  return (
    <div className="plan-accordion">
      {expandable ? (
        <div className="plan-summary expandable" role="button" tabIndex={0} aria-expanded={open} onClick={toggle} onKeyDown={onKeyDown}>
          <div className="plan-content">{renderPlan(selected, index)}</div>
          <span className="plan-arrow" aria-hidden="true">
            {open ? '▲' : '▼'}
          </span>
        </div>
      ) : (
        <div className="plan-summary">
          <div className="plan-content">{renderPlan(selected, index)}</div>
        </div>
      )}
      {expandable && open ? (
        <div className="plan-options">
          {plans.map((plan, planIndex) => (
            <button
              className={`plan-option ${planIndex === index ? 'is-selected' : ''}`}
              key={planIndex}
              type="button"
              onClick={() => {
                onSelect(planIndex);
                setOpen(false);
              }}
            >
              {renderPlan(plan, planIndex)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
