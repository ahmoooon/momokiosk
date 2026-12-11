import { Svg, type IconProps } from './Svg';

export function PaletteIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.4-1.3-1.8-1.3-3s.9-1.8 2.2-1.8h2.1c1.9 0 3.7-1.4 3.7-4C20.5 6.4 16.7 3.5 12 3.5Z" />
      <circle cx="7.5" cy="11" r="1.1" />
      <circle cx="10" cy="7.3" r="1.1" />
      <circle cx="14.5" cy="7.3" r="1.1" />
    </Svg>
  );
}
