/** The mascot's head and magnifier, cropped out of the square picture. */
export function Mascot() {
  return (
    <span className="relative block size-8 shrink-0 overflow-hidden">
      <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" className="absolute top-0 -left-[3px] size-[50px] max-w-none" />
    </span>
  )
}
