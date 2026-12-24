import styles from './invitation.module.scss';

export function css(...names) {
  return names
    .filter(Boolean)
    .flatMap((name) => name.split(' '))
    .map((name) => styles[name])
    .filter(Boolean)
    .join(' ');
}
