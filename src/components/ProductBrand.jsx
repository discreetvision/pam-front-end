import { version } from '../../package.json';
import logo from '../assets/kubernesis-logo.png';

export default function ProductBrand({ href, className = '' }) {
  const Brand = href ? 'a' : 'div';
  return (
    <Brand href={href} className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}>
      <img src={logo} alt="" className="size-9 shrink-0 object-contain" />
      <div className="flex flex-col gap-0.5 whitespace-nowrap leading-none">
        <strong className="text-sm font-bold">KSPLPAM</strong>
        <small className="text-[11px] font-medium tabular-nums">v{version}</small>
      </div>
    </Brand>
  );
}
