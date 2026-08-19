import { redirect } from "next/navigation";
import {
  adminPasswordConfigured,
  getAdminUser,
} from "../../chatgpt-auth";

export const dynamic = "force-dynamic";

function safeReturnTo(value?: string | string[]) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/admin";
  return raw.startsWith("/admin/login") ? "/admin" : raw;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const returnTo = safeReturnTo(params.return_to);
  const error = params.error === "1";

  if (await getAdminUser()) redirect(returnTo);

  const configured = adminPasswordConfigured();

  return (
    <main className="admin-login-shell">
      <form
        action="/admin/login/submit"
        method="post"
        className="admin-login-card"
      >
        <span>PAINEL ADMIN</span>
        <h1>Entrar no painel</h1>
        <p>
          {configured
            ? "Digite a senha administrativa para editar o portfolio."
            : "Configure ADMIN_PASSWORD nas variaveis de ambiente para ativar o acesso em producao."}
        </p>
        <input type="hidden" name="return_to" value={returnTo} />
        <label>
          Senha
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            disabled={!configured}
            required
          />
        </label>
        {error && <strong>Senha incorreta.</strong>}
        <button type="submit" disabled={!configured}>
          Entrar
        </button>
      </form>
    </main>
  );
}
