import React from "react";

export function EasyMapsLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#3730A3" />
      <path
        d="M20 7C14.477 7 10 11.477 10 17C10 24.5 20 33.5 20 33.5C20 33.5 30 24.5 30 17C30 11.477 25.523 7 20 7Z"
        fill="#FFFFFF"
      />
      <circle cx="20" cy="17" r="4.5" fill="#2563EB" />
      <path
        d="M20 10.5L21.5 13.5H18.5L20 10.5Z"
        fill="#38BDF8"
      />
    </svg>
  );
}
