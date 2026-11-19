import { tenantRoleLabels, roleLabels } from '../../config/roles';
export const loginRoles = [['super_admin', roleLabels.super_admin], ...Object.entries(tenantRoleLabels).map(([role, label]) => [role, role === 'admin' ? 'Tenant Admin' : label])];
export default function LoginRoleTabs({ role, disabled = false }) {
  return <nav aria-label="Sign-in role" className="login-role-tabs login-role-selector">{loginRoles.map(([value, label]) => <a key={value} href={value === 'user' ? '/user/login' : '/?role=' + value} aria-current={role === value ? 'page' : undefined} aria-disabled={disabled} onClick={event => { if (disabled) event.preventDefault(); }} className="login-role-option">{label}</a>)}</nav>;
}
