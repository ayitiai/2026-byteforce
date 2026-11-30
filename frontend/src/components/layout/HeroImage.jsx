/**
 * Tilted photo card used in page heroes, with optional overlays (children)
 * positioned over its corners.
 */
export default function HeroImage({ src, alt, width, height, label, children }) {
  return (
    <div className="relative mx-auto h-[22rem] w-full max-w-[38rem] sm:h-[25rem] lg:h-[31rem] lg:max-w-none" role="group" aria-label={label}>
      <div className="absolute inset-x-2 bottom-0 top-3 overflow-hidden rounded-[2rem] border border-white/15 bg-white/10 shadow-[0_22px_50px_rgba(11,25,48,0.28)] sm:inset-x-5 motion-safe:rotate-0">
        <img src={src} alt={alt} width={width} height={height} fetchPriority="high" className="size-full object-cover" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0B1930]/75 via-[#0B1930]/10 to-transparent" />
      </div>
      {children}
    </div>
  )
}
