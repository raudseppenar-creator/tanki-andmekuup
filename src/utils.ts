export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export const TYPE_LABELS: Record<string, string> = {
  lightTank: 'Light',
  mediumTank: 'Medium',
  heavyTank: 'Heavy',
  'AT-SPG': 'TD',
  SPG: 'SPG',
};

const fmt = new Intl.NumberFormat('et-EE');

export function fmtNum(n: number): string {
  return fmt.format(Math.round(n));
}

export function typeAccent(type: string): string {
  switch (type) {
    case 'heavyTank':
      return 'text-amber-300';
    case 'mediumTank':
      return 'text-olive-300';
    case 'lightTank':
      return 'text-sky-300';
    case 'AT-SPG':
      return 'text-rose-300';
    case 'SPG':
      return 'text-emerald-300';
    default:
      return 'text-stone-300';
  }
}
