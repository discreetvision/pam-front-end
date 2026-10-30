import brandMark from "../assets/brand-mark.svg";
export function BrandMark() {
    return (<div className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-[#24c8a5] shadow-[0_0_24px_rgba(36,200,165,.22)]">
      <img src={brandMark} alt="" aria-hidden="true" className="h-[18px] w-[18px]"/>
      <span className="absolute right-0 top-0 h-2 w-2 rounded-bl-full bg-white/35"/>
    </div>);
}
