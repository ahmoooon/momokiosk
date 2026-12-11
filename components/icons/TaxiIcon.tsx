import { Svg, type IconProps } from './Svg';

export function TaxiIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 16.5V12l1.8-4.5h10.4L19 12v4.5" />
      <path d="M3.5 16.5h17v2h-17z" />
      <path d="M9.5 7.5 10 5h4l.5 2.5" />
      <path d="M5 12h14" />
      <circle cx="8" cy="14.3" r=".6" />
      <circle cx="16" cy="14.3" r=".6" />
    </Svg>
  );
}
