import { useState } from "react";
import { ImageOff } from "lucide-react";

export function ProductImage({
  src,
  alt,
  className = "",
  imgClassName = "",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-ink-100 via-white to-brand-50 ${className}`}
        aria-label={alt}
      >
        <ImageOff className="h-8 w-8 text-ink-300" />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-ink-50 ${className}`}>
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        loading="lazy"
        className={`h-full w-full object-cover transition duration-500 ${imgClassName}`}
      />
    </div>
  );
}