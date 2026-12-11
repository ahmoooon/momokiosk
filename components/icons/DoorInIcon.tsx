import { Svg, type IconProps } from './Svg';

export function DoorInIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M13 4h6v16h-6" />
      <path d="M3.5 12H14" />
      <path d="m10 8 4 4-4 4" />
    </Svg>
  );
}
