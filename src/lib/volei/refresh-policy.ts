/** Reference pages and exported documents do not need live roster polling. */
export function needsVolleyRefresh(path: string | null) {
  return (
    !!path &&
    !(
      path.includes("lista-presenca") ||
      path.includes("entrar") ||
      path === "/volei/privacidade" ||
      /\/(ajuda|portaria|historico|relatorio)(\/|$)/.test(path)
    )
  );
}
