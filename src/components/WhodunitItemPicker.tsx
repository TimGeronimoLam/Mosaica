import type { WhodunitObjectKind } from '../types';
import { DEFAULT_ITEMS, ITEM_GROUPS, MAX_ITEMS, MIN_ITEMS, WHODUNIT_ITEMS, randomItems } from '../lib/modes/whodunitItems';
import { useT } from '../i18n';
import { ObjectIcon } from './svg/WhodunitIcons';
import { IconChevronDown, IconShuffle } from './Icons';

function Thumb({ kind }: { kind: WhodunitObjectKind }) {
  return (
    <svg viewBox="0 0 1 1" width="28" height="28" aria-hidden="true">
      <ObjectIcon kind={kind} />
    </svg>
  );
}

/** Which things are in the flat: a summary of the choice that opens into the whole collection, grouped by room. */
export function WhodunitItemPicker({ items, onChange }: { items: WhodunitObjectKind[]; onChange: (items: WhodunitObjectKind[]) => void }) {
  const t = useT();
  const w = t.whodunit;
  const chosen = new Set(items);
  const full = items.length >= MAX_ITEMS;
  const ordered = WHODUNIT_ITEMS.filter((i) => chosen.has(i.kind)).map((i) => i.kind);
  const same = (a: WhodunitObjectKind[], b: WhodunitObjectKind[]) => a.length === b.length && a.every((k) => b.includes(k));

  const toggle = (kind: WhodunitObjectKind) => {
    if (chosen.has(kind)) {
      if (items.length > MIN_ITEMS) onChange(items.filter((k) => k !== kind));
    } else if (!full) onChange([...items, kind]);
  };

  return (
    <details className="item-picker">
      <summary>
        <span className="item-picker-chosen" aria-hidden="true">
          {ordered.map((kind) => (
            <Thumb key={kind} kind={kind} />
          ))}
        </span>
        <span className="item-picker-open">
          {w.itemsChange} <span className="hint">({w.itemsCount(items.length, MAX_ITEMS)})</span>
          <IconChevronDown size={16} />
        </span>
      </summary>
      <p className="hint">{w.itemsHint(MIN_ITEMS, MAX_ITEMS)}</p>
      <p className="hint item-picker-full" role="status">
        {full ? w.itemsFull(MAX_ITEMS) : ''}
      </p>
      <div className="panel-row">
        <button className="btn small" disabled={same(items, DEFAULT_ITEMS)} onClick={() => onChange([...DEFAULT_ITEMS])}>
          {w.itemsDefaults}
        </button>
        <button className="btn small" onClick={() => onChange(randomItems())}>
          <IconShuffle size={16} /> {w.itemsSurprise}
        </button>
      </div>
      {ITEM_GROUPS.map((group) => (
        <fieldset key={group} className="item-group">
          <legend>{group === 'anywhere' ? w.anywhere : w.rooms[group].name}</legend>
          <div className="item-tiles">
            {WHODUNIT_ITEMS.filter((i) => i.group === group).map(({ kind }) => {
              const on = chosen.has(kind);
              const locked = on ? items.length <= MIN_ITEMS : full;
              return (
                <button
                  key={kind}
                  type="button"
                  className={`item-tile${on ? ' is-on' : ''}`}
                  aria-pressed={on}
                  aria-disabled={locked || undefined}
                  onClick={() => toggle(kind)}
                >
                  <Thumb kind={kind} />
                  <span>{w.objects[kind].name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </details>
  );
}
