import { Svg, type IconProps } from './Svg';

export function BellIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 17.5h16" />
      <path d="M5.5 17.5a6.5 6.5 0 0 1 13 0" />
      <path d="M12 8.5V7" />
      <path d="M10.5 7h3" />
      <path d="M3 20.5h18" />
    </Svg>
  );
}
