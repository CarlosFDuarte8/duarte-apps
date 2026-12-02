"use client";
import Link from "next/link";
import { LinkPending } from "./link-pending";
import { ActivityProvider } from "./activity";
import { CircleHelp, PanelLeft, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { logoutVolei as logout } from "@/app/volei/entrar/actions";
import { VolleyIcon } from "./volley-icon";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";
import { VolleyPage } from "./page-frame";
import { VolleyBrand } from "./brand";
import { NetworkStatus } from "./network-status";
import { needsVolleyRefresh } from "@/lib/volei/refresh-policy";
import "./design-tokens.css";
import "./shell.css";
import "@/components/ui/shadcn.css";
import "./mobile.css";
import "./theme.css";
import "./color-mode.css";
import "./navigation.css";
import "./primitives.css";
import { canAccess, ownerVolleyAccess, type VolleyAccess } from "@/lib/volei/permissions";
export function VoleiShell({
  children,
  admin = false,
  access = ownerVolleyAccess,
}: {
  children: React.ReactNode;
  admin?: boolean;
  access?: VolleyAccess;
}) {
  const path = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const lastRefresh = useRef(0);
  useEffect(() => {
    if (!needsVolleyRefresh(path)) return;
    const refresh = () => {
      if (
        !navigator.onLine || document.visibilityState !== "visible" ||
        refreshing ||
        Date.now() - lastRefresh.current < 5000 ||
        document.activeElement?.closest("form") ||
        document.querySelector('.volley-operation-loading, [data-court-operations][aria-busy="true"], [role="dialog"]:not([hidden]):not([data-state="closed"]), [role="alertdialog"]:not([hidden]):not([data-state="closed"]), dialog[open]')
      )
        return;
      lastRefresh.current = Date.now();
      startRefresh(() => router.refresh());
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [path, router, refreshing]);
  const links = admin
    ? ([
        ["/admin/volei", "Visão geral", "ball", "Jogos"],
        ["/admin/volei/membros", "Membros", "users", "Membros"],
        ["/admin/volei/convidados", "Convidados", "users", "Convidados"],
        ["/admin/volei/frequencia", "Frequência", "check", "Frequência"],
        ["/volei", "Área pública", "arrow", "Público"],
        ["/admin/volei/acessos", "Acessos e perfis", "shield", "Acessos"],
        ["/admin/volei/avisos", "Central de avisos", "check", "Avisos"],
      ] as const).filter(([href]) => access.owner || href === "/admin/volei" || href === "/volei" ||
        (href === "/admin/volei/membros" && (canAccess(access,"members.review") || canAccess(access,"members.status"))) ||
        (href === "/admin/volei/frequencia" && canAccess(access,"presence.manage")))
    : ([
        ["/volei", "Jogos e presenças", "ball", "Jogos"],
        ["/volei/meu-cadastro", "Meu cadastro", "users", "Meu cadastro"],
        ["/volei/avisos", "Central de avisos", "check", "Avisos"],
        ["/volei/entrar", "Acesso administrativo", "shield", "Admin"],
      ] as const);
  return (
    <ActivityProvider>
      <div
        data-ui="quadra"
        data-court-page={admin && /^\/admin\/volei\/[^/]+\/quadra$/.test(path ?? "") || undefined}
        data-members-directory={admin && access.owner && path === "/admin/volei/membros" || undefined}
        className={`volley-app${admin ? "" : " volley-public"}${collapsed ? " volley-sidebar-collapsed" : ""}`}
      >
        <a href="#volley-main" className="volley-skip-link">Pular para o conteúdo</a>
        <aside className="volley-sidebar" id="volley-navigation">
          <VolleyBrand admin={admin} />
          <div className="volley-mode">
            {admin ? "GESTÃO DO GRUPO" : "DENTRO DE QUADRA"}
          </div>
          <nav aria-label="Navegação do vôlei">
            {links.map(([href, label, icon, mobileLabel]) => (
              <Link
                key={href}
                href={href}
                className={href === "/admin/volei/acessos" || href === "/admin/volei/avisos" ? "volley-access-nav" : undefined}
                aria-label={label}
                title={collapsed ? label : undefined}
                aria-current={
                  path === href ||
                  (href === "/volei" &&
                    !admin &&
                    path?.startsWith("/volei/jogo/")) ||
                  (href === "/admin/volei" &&
                    path?.startsWith("/admin/volei/") &&
                    !path?.startsWith("/admin/volei/membros") &&
                    !path?.startsWith("/admin/volei/convidados") &&
                    !path?.startsWith("/admin/volei/notificacoes") &&
                    !path?.startsWith("/admin/volei/acessos") &&
                    !path?.startsWith("/admin/volei/avisos") &&
                    !path?.startsWith("/admin/volei/frequencia")) ||
                  ((href === "/admin/volei/membros" ||
                    href === "/admin/volei/convidados" ||
                    href === "/admin/volei/frequencia") &&
                    path?.startsWith(`${href}/`))
                    ? "page"
                    : undefined
                }
              >
                <span aria-hidden="true">
                  <VolleyIcon name={icon} />
                </span>
                <span className="volley-nav-label">{label}</span>
                <span className="volley-nav-mobile-label">{mobileLabel}</span>
                <LinkPending />
              </Link>
            ))}
          </nav>
          <footer>
            <div className="volley-account">
              <span>
                <VolleyIcon name={admin ? "shield" : "ball"} />
              </span>
              <div>
                <strong>{admin ? access.owner ? "Administrador" : access.name ?? "Auxiliar" : "Vôlei da galera"}</strong>
                <small>
                  {admin ? access.owner ? "Gestão do grupo" : access.profileName ?? "Acesso de auxiliar" : "Área dos participantes"}
                </small>
              </div>
            </div>
            {admin ? (
              <>
                {access.owner && <Link href="/admin">Sistema de escalas ↗</Link>}
                <Link href="/volei">Área pública ↗</Link>
                <form action={logout}>
                  <Button
                    variant="outline"
                    type="submit"
                    aria-label="Sair da conta"
                  >
                    <LogOut aria-hidden="true" />
                    <span>Sair da conta</span>
                  </Button>
                </form>
              </>
            ) : (
              <span>Organize. Confirme. Jogue.</span>
            )}
            <Link href="/volei/privacidade">Política de Privacidade</Link>
            {/* versao do app */}
            <small>Versão 1.0.0</small>
          </footer>
        </aside>
        <div className="volley-body">
          <header className="volley-top">
            <VolleyBrand admin={admin} mobile />
            <div className="vx-desktop-context">
              <Button
                className="volley-menu-toggle"
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(!collapsed)}
                aria-controls="volley-navigation"
                aria-expanded={!collapsed}
                aria-label={
                  collapsed ? "Expandir menu lateral" : "Recolher menu lateral"
                }
              >
                <PanelLeft aria-hidden="true" />
              </Button>
              <span className="volley-header-divider" />
              <strong>
                {path?.includes("avisos")
                  ? "Central de avisos"
                  : path?.includes("acessos")
                  ? "Acessos e perfis"
                  : path?.includes("configuracoes")
                  ? "Configurações do grupo"
                  : path === "/volei/privacidade"
                  ? "Política de Privacidade"
                  : path?.includes("notificacoes")
                  ? "Solicitações"
                  : path?.includes("ajuda")
                    ? "Ajuda"
                    : (links.find(
                        ([href]) =>
                          path === href ||
                          (href !== "/admin/volei" &&
                            href !== "/volei" &&
                            path?.startsWith(`${href}/`)),
                      )?.[1] ??
                      (admin ? "Gestão do encontro" : "Jogos e presenças"))}
              </strong>
            </div>
            <div className="vn-header-actions">
              <Link
                href={admin ? "/admin/volei/ajuda" : "/volei/ajuda"}
                className="volley-help-link volley-header-icon"
                aria-label="Ajuda e orientações"
                title="Ajuda e orientações"
              >
                <CircleHelp aria-hidden="true" />
              </Link>
              {admin && access.owner && <NotificationBell />}
              <ThemeToggle />
              <span className="volley-tag">● Vôlei</span>
              {admin && (
                <form action={logout} className="volley-mobile-logout">
                  <button type="submit">{admin && access.owner && path === "/admin/volei/membros" && <LogOut aria-hidden="true" />}Sair</button>
                </form>
              )}
            </div>
          </header>
          <VolleyPage><NetworkStatus />{children}</VolleyPage>
        </div>
      </div>
    </ActivityProvider>
  );
}
export function AdminSystemShell({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback: React.ReactNode;
}) {
  const pathname = usePathname();
  return pathname?.startsWith("/admin/volei") ? (
    <VoleiShell admin>{children}</VoleiShell>
  ) : (
    fallback
  );
}
