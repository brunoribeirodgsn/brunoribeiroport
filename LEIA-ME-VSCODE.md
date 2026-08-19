# Portfólio Bruno Ribeiro — uso no VSCode

Este pacote contém o código-fonte completo do portfólio e do painel administrativo.

## Requisitos

- Windows 10 ou 11
- Node.js 22.13 ou mais recente
- Visual Studio Code

## Como abrir e executar

1. Extraia o arquivo ZIP.
2. Abra a pasta `bruno-ribeiro-portfolio` no VSCode.
3. Abra o terminal do VSCode.
4. Instale as dependências:

```bash
npm install
```

5. No PowerShell ou Prompt de Comando do Windows, inicie com:

```bash
npx vite
```

Se estiver usando Git Bash ou WSL, também pode usar:

```bash
npm run dev
```

6. Abra no navegador o endereço exibido no terminal, normalmente `http://localhost:3000`.

## Painel administrativo local

Acesse:

```text
http://localhost:3000/admin
```

Para publicar em Vercel ou outro servidor Next comum, configure a variavel de ambiente:

```text
ADMIN_PASSWORD=sua-senha-forte-aqui
```

Depois acesse `/admin`, entre com essa senha e o painel ficara liberado por sessao segura.

No ambiente local, o painel abre sem login para facilitar a edição. No site publicado, ele continua protegido pelo login do proprietário.

## Pastas principais

- `app/`: páginas, APIs e estilos globais.
- `components/`: componentes da home, projetos e painel administrativo.
- `lib/`: conteúdo padrão e configurações de tipografia.
- `db/`: estrutura do banco de dados.
- `drizzle/`: migrações do banco.
- `public/`: imagem do hero, favicon e arquivos públicos.
- `worker/`: integração do aplicativo com Cloudflare.

## Onde editar

- Layout e estilos: `app/globals.css`
- Conteúdo padrão: `lib/content.ts`
- Home: `components/PortfolioSite.tsx`
- Painel administrativo: `components/AdminPanel.tsx`
- Página geral de projetos: `components/ProjectsPage.tsx`
- Página interna de projeto: `components/ProjectDetailPage.tsx`
- Catálogo de ferramentas: `components/ToolLogo.tsx`

## Banco e imagens

O projeto utiliza Cloudflare D1 para conteúdo e mensagens e R2 para imagens enviadas pelo painel. Ao executar localmente, os dados de teste ficam no ambiente local do projeto.

O conteúdo e as imagens que já estão no site publicado ficam armazenados na infraestrutura online e não são incluídos fisicamente no ZIP. O código completo, a estrutura do banco e o conteúdo padrão estão incluídos.

## Antes de enviar alterações para produção

Faça uma cópia de segurança da pasta. Não compartilhe publicamente arquivos `.env` caso você crie algum com chaves ou senhas.
