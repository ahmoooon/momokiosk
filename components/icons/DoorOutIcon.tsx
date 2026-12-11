import { Svg, type IconProps } from './Svg';

export function DoorOutIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M11 4H5v16h6" />
      <path d="M9.5 12H20" />
      <path d="m16 8 4 4-4 4" />
    </Svg>
  );
}
