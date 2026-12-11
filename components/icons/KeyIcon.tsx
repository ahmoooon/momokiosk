import { Svg, type IconProps } from './Svg';

export function KeyIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h8.5" />
      <path d="M17.5 12v3" />
      <path d="M20.5 12v2" />
    </Svg>
  );
}
