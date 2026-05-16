import { useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type LazyImageProps = React.ImgHTMLAttributes<HTMLImageElement> & {
  alt: string;
  wrapperClassName?: string;
};

/**
 * Imagem com lazy loading nativo, placeholder canvas + icone Lucide,
 * fallback automatico em erro. `alt` obrigatorio para acessibilidade.
 */
export function LazyImage({
  src,
  alt,
  className,
  wrapperClassName,
  ...rest
}: LazyImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const showPlaceholder = !src || errored || !loaded;

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-[#F3EFE8]",
        wrapperClassName,
      )}
    >
      {showPlaceholder && (
        <div className="absolute inset-0 flex items-center justify-center text-[#C9C2B5]">
          <ImageIcon strokeWidth={2} className="h-8 w-8" aria-hidden="true" />
        </div>
      )}
      {src && !errored && (
        <img
          {...rest}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={cn(
            "h-full w-full object-cover transition-opacity duration-200",
            loaded ? "opacity-100" : "opacity-0",
            className,
          )}
        />
      )}
    </div>
  );
}
