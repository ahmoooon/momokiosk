import { Svg, type IconProps } from './Svg';

export function BurgerIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 10a7.5 5 0 0 1 15 0z" />
      <path d="M3.5 13.5c1.4 0 1.4 1 2.8 1s1.4-1 2.8-1 1.4 1 2.9 1 1.4-1 2.8-1 1.4 1 2.8 1 1.4-1 2.9-1" />
      <path d="M4.5 17h15v.5a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5z" />
    </Svg>
  );
}
