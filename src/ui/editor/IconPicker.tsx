import { type ReactElement, useEffect, useRef, useState } from 'react';
import type { IconName } from '../../domain/model/iconNames';
import { Modal } from '../Modal';
import { ICON_SET, iconLabel, searchIcons } from '../shapes/iconSet';

interface IconPickerProps {
  readonly onPick: (name: IconName) => void;
  readonly onClose: () => void;
}

export function IconPicker({ onPick, onClose }: IconPickerProps): ReactElement {
  const [query, setQuery] = useState('');
  const names = searchIcons(query);
  const search = useRef<HTMLInputElement>(null);

  // Not autoFocus: that runs before the dialog opens, which then focuses its first button.
  useEffect(() => search.current?.focus(), []);

  return (
    <Modal title="Change icon" onClose={onClose}>
      <input
        ref={search}
        type="search"
        className="icon-search"
        aria-label="Search icons"
        placeholder="Search, such as payment or queue"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="icon-grid">
        {names.map((name) => {
          const { icon: Icon } = ICON_SET[name];
          const label = iconLabel(name);
          return (
            <button
              key={name}
              type="button"
              className="button"
              aria-label={label}
              title={label}
              onClick={() => onPick(name)}
            >
              <Icon size={24} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <p className="icon-count" role="status">
        {names.length === 0 ? 'No icons found' : `${names.length} icons`}
      </p>
    </Modal>
  );
}
