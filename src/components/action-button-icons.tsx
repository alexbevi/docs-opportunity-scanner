import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function IconBase({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function RunScanIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 3.5V12.5L12 8L5 3.5Z" fill="currentColor" />
    </IconBase>
  );
}

export function CancelScanIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="4" width="8" height="8" rx="1.2" fill="currentColor" />
    </IconBase>
  );
}

export function PurgeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path
        d="M4.4 11.9L8.6 7.7L10.5 9.6L6.3 13.8H4.4V11.9ZM9.3 7L10.3 6C10.7 5.6 10.7 5 10.3 4.6L9.4 3.7C9 3.3 8.4 3.3 8 3.7L7 4.7L9.3 7Z"
        fill="currentColor"
      />
    </IconBase>
  );
}

export function DeleteSiteIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path
        d="M6.1 2.7H9.9L10.6 3.5H13V4.9H3V3.5H5.4L6.1 2.7ZM5 6.1H6.2V12.3H5V6.1ZM7.4 6.1H8.6V12.3H7.4V6.1ZM9.8 6.1H11V12.3H9.8V6.1Z"
        fill="currentColor"
      />
    </IconBase>
  );
}
