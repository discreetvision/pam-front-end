import wordmark from '../assets/kubernesis-logo.png';

export default function ProductBrand({ href, className = '', imageClassName = 'w-32 sm:w-36' }) {
  const Brand = href ? 'a' : 'div';
  return (
    <Brand href={href} className={`inline-flex shrink-0 items-center ${className}`}>
      <img src={wordmark} alt="Kubernesis" width={1074} height={216} className={`block h-auto max-w-full object-contain ${imageClassName}`} />
    </Brand>
  );
}
