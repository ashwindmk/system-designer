import { type ReactElement, useEffect, useRef, useState } from 'react';
import type { IconName } from '../../domain/model/iconNames';
import { Modal } from '../Modal';
import { IconPicture } from '../shapes/IconShape';
import { iconLabel, isLogo, searchIcons } from '../shapes/iconSet';

interface IconPickerProps {
  readonly title: string;
  readonly onPick: (name: IconName) => void;
  readonly onClose: () => void;
}

export function IconPicker({ title, onPick, onClose }: IconPickerProps): ReactElement {
  const [query, setQuery] = useState('');
  const names = searchIcons(query);
  const sections = [
    { heading: 'General', names: names.filter((name) => !isLogo(name)) },
    { heading: 'Technologies', names: names.filter(isLogo) },
  ];
  const search = useRef<HTMLInputElement>(null);

  // Not autoFocus: that runs before the dialog opens, which then focuses its first button.
  useEffect(() => search.current?.focus(), []);

  return (
    <Modal title={title} onClose={onClose}>
      <input
        ref={search}
        type="search"
        className="icon-search"
        aria-label="Search icons"
        placeholder="Search, such as user, web, redis or s3"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="icon-list">
        {sections.map(
          ({ heading, names }) =>
            names.length > 0 && (
              <section key={heading}>
                <h3>{heading}</h3>
                <div className="icon-grid">
                  {names.map((name) => (
                    <button
                      key={name}
                      type="button"
                      className="button"
                      aria-label={iconLabel(name)}
                      title={iconLabel(name)}
                      onClick={() => onPick(name)}
                    >
                      <IconPicture
                        name={name}
                        size={28}
                        color="currentColor"
                        logoTile="var(--logo-tile)"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ),
        )}
      </div>
      <p className="icon-count" role="status">
        {names.length === 0 ? 'No icons found' : `${names.length} icons`}
      </p>
    </Modal>
  );
}
