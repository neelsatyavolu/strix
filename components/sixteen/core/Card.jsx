'use client';
import s from './Card.module.css';
import { cx } from './cx';

/**
 * Card — a plane one step above the page, with no border or shadow. Don't nest
 * cards. `interactive` and `selected` are for cards that are themselves a choice.
 */
export function Card({
  padding = 'md',
  interactive = false,
  selected = false,
  as: Tag = 'div',
  className,
  children,
  ...rest
}) {
  return (
    <Tag
      className={cx(s.card, s[`pad-${padding}`], interactive && s.interactive, selected && s.selected, className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
