export default function WorkspaceCompany({ name, className = '' }) {
  const company = name?.trim();
  if (!company) return null;

  return <div className={`mt-auto shrink-0 border-t px-4 py-3 text-left text-xs font-semibold [overflow-wrap:anywhere] ${className}`}>
    {company}
  </div>;
}
