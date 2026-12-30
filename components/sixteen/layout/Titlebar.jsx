'use client';
import { Icon } from '../Icon';
import { IconButton } from '../core/IconButton';
import s from './Shell.module.css';
import { cx } from '../core/cx';

/**
 * Titlebar — unified toolbar over the content pane. Drag handle for the desktop
 * window. Leading: optional back button + title (with an optional `crumb` before
 * it). `onMenu` adds the phone-only button that opens the sidebar.
 * `inset` reserves room for the traffic lights when there's no sidebar. `quiet`
 * hides the title until the page's own heading has scrolled away.
 */
export function Titlebar({
  title = '',
  crumb = null,
  onBack = null,
  onMenu = null,
  inset = false,
  trailing = null,
  quiet = false,
  style,
}) {
  return (
    <div className={cx(s.titlebar, inset && s.inset, quiet && s.quiet)} style={style}>
      <div className={s.leading}>
        {onMenu && (
          <IconButton size="sm" label="Open menu" onClick={onMenu} className={s.menuBtn}>
            <Icon name="menu" size={18} />
          </IconButton>
        )}
        {onBack && (
          <IconButton size="sm" label="Back" onClick={onBack}>
            <Icon name="chevron-left" size={18} />
          </IconButton>
        )}
        <span className={s.title}>
          {crumb && <span className={s.crumb}>{crumb} <span aria-hidden>/</span> </span>}
          {title}
        </span>
      </div>
      <div className={s.trailing}>{trailing}</div>
    </div>
  );
}
