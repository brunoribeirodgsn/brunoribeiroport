import { redirect } from "next/navigation";
import { getAdminUser } from "../../chatgpt-auth";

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
  const error = params.error;

  if (await getAdminUser()) redirect(returnTo);

  return (
    <main className="admin-login-shell">
      <form
        action="/admin/login/submit"
        method="post"
        className="admin-login-card"
      >
        <span>PAINEL ADMIN</span>
        <h1>Entrar no painel</h1>
        <p>Digite a senha administrativa para editar o portfolio.</p>
        <input type="hidden" name="return_to" value={returnTo} />
        <label>
          Senha
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error === "1" && <strong>Senha incorreta.</strong>}
        {error === "missing" && (
          <strong>ADMIN_PASSWORD nao esta disponivel neste deploy.</strong>
        )}
        <button type="submit">Entrar</button>
      </form>
    </main>
  );
}
