"use client";

import Image from "next/image";

import { logoSrc, useBrand } from "@/lib/brand/brand-store";

export function BrandLogo() {
  const brand = useBrand();
  return (
    <div className="flex items-center gap-2">
      <Image
        src={logoSrc(brand)}
        alt={brand.institution_name}
        width={44}
        height={44}
        priority
        unoptimized={Boolean(brand.logo)}
        className="block size-11 shrink-0 object-contain"
      />
      <span className="text-[20px] font-bold pt-2">{brand.system_name}</span>
    </div>
  );
}