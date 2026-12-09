const metadata = ["environment", "tags", "notes"];

export const accountImportColumns = {
  database: {
    label: "Database",
    required: ["platform", "host", "username", "password"],
    conditional: {
      service_name: "Required for Oracle.",
      trusted_ca: "PEM for MySQL, MongoDB, PostgreSQL, or SQL Server. Required when SQL Server uses custom_ca.",
    },
    optional: ["port", "database", "use_tls", "tls_verification_mode", ...metadata],
    help: [
      "platform accepts mysql, mongodb, postgresql, mssql, or oracle. Leave port blank to use the standard port.",
      "For MongoDB, use_tls accepts true or false. The database column specifies the authentication database.",
      "SQL Server tls_verification_mode accepts public_trust, custom_ca, or no_verify. With a blank mode, PAM uses the supplied CA or public trust. Use no_verify only for local development, such as host.docker.internal.",
    ],
  },
  server: {
    label: "Server",
    required: ["os_type", "host", "username", "auth_type", "raw_secret"],
    conditional: { ssh_host_public_key: "Required for Linux. Enter the server’s verified SSH public host key." },
    optional: ["port", "connection_protocol", "credential_type", "passphrase", ...metadata],
    help: [
      "os_type accepts linux, macos, or windows. connection_protocol defaults to ssh. Windows also supports winrm_https with password authentication.",
      "Set auth_type to password or ssh_key and put the password or private key in raw_secret. Use passphrase for an encrypted private key.",
      "credential_type accepts privileged, service, or standard. The default is privileged.",
    ],
  },
  api_credential: {
    label: "API credential",
    required: ["credential_type", "client_id", "secret"],
    optional: ["token_url", "scopes", "expires_at", ...metadata],
    help: ["credential_type accepts oauth_client, api_key, service_account, or other. Use ISO 8601 for expires_at."],
  },
  web_account: {
    label: "Website login",
    required: ["website_url", "username", "password"],
    optional: metadata,
    help: ["website_url must start with https:// or http://."],
  },
  cloud_application: {
    label: "Cloud application",
    providers: {
      microsoft_entra: { label: "Microsoft Entra ID", required: ["tenant_id", "client_id", "client_secret"] },
      aws: { label: "AWS", required: ["access_key_id", "secret_access_key"], optional: ["region", "session_token"] },
      google_workspace: { label: "Google Workspace", required: ["service_account_email", "delegated_admin_email", "private_key"] },
      azure_key_vault: { label: "Azure Key Vault", required: ["tenant_id", "client_id", "client_secret", "vault_url"] },
    },
  },
};

export function getAccountImportColumns(type, provider) {
  const definition = accountImportColumns[type];
  if (definition.providers) {
    const selected = definition.providers[provider];
    return {
      required: ["account_type", "title", "provider", ...selected.required],
      conditional: {},
      optional: [...(selected.optional || []), ...metadata],
      help: [],
    };
  }
  return { ...definition, required: ["account_type", "title", ...definition.required], conditional: definition.conditional || {} };
}

export function makeAccountImportTemplate(type, provider) {
  const { required, conditional, optional } = getAccountImportColumns(type, provider);
  const columns = [...required, ...Object.keys(conditional), ...optional];
  const values = columns.map(column => column === "account_type" ? type : column === "provider" ? provider : "");
  return [columns.join(","), values.join(","), ""].join("\r\n");
}
